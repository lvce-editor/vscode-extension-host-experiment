// The compat worker's session against a scripted host. Both sides use VS Code's own
// protocol code and a real message port, so the order of messages is the real one.
import assert from 'node:assert/strict'
import { type TestContext, test } from 'node:test'
import { MessageChannel } from 'node:worker_threads'
import { createProtocol } from '../../packages/vscode-compat-worker/src/HostConnection.ts'
import { Session } from '../../packages/vscode-compat-worker/src/Session.ts'
import {
  createMessageOfType,
  ExtHostContext,
  MainContext,
  type Methods,
  MessageType,
  RPCProtocol,
  URI,
} from '../../packages/vscode-ext-host/protocol/index.js'

const range = (startColumn: number, endColumn: number) => ({
  endColumn,
  endLineNumber: 1,
  startColumn,
  startLineNumber: 1,
})

const setup = async (context: TestContext, overrides: Record<string, Methods> = {}) => {
  const calls: (readonly [method: string, ...args: any[]])[] = []
  const reports: any[] = []
  const notified: string[] = []
  const { port1, port2 } = new MessageChannel()
  context.after(() => port1.close())

  const hostProtocol = createProtocol(port2 as any)
  const initialized = Promise.withResolvers<any>()
  const subscription = hostProtocol.onMessage((message) => {
    subscription.dispose()
    initialized.resolve(JSON.parse(message.toString()))
    hostProtocol.send(createMessageOfType(MessageType.Initialized))
  })
  hostProtocol.send(createMessageOfType(MessageType.Ready))

  const creating = Session.create({
    bridge: async () => undefined,
    hostPort: port1 as any,
    notifyDiagnosticsChanged: (uri) => notified.push(uri),
    services: async (method, ...args) => {
      if (method === 'Services.initialize') {
        const manifest = { activationEvents: ['onLanguage:css'], main: './x.js', name: 'x', publisher: 'test' }
        return { extensions: [{ manifest, path: '/extensions/x' }], storagePath: '/storage' }
      }
      if (method === 'Services.writeReport') {
        reports.push(args[0])
      }
      return undefined
    },
    settings: {},
    showMessage() {},
    vscodeVersion: '1.0.0',
    workspaceFolder: '/workspace',
  })
  const initData = await initialized.promise
  const rpc = new RPCProtocol(hostProtocol)
  for (const [name, identifier] of Object.entries(ExtHostContext)) {
    const methods = overrides[name] ?? {}
    rpc.set(
      identifier,
      new Proxy(
        {},
        {
          get:
            (_target, method) =>
            (...args: any[]) => {
              calls.push([String(method), ...args])
              return methods[String(method)]?.(...args)
            },
        },
      ),
    )
  }
  const mainThread = Object.fromEntries(Object.entries(MainContext).map(([name, id]) => [name, rpc.getProxy(id)]))
  const session = await creating
  return { calls, initData, mainThread, notified, reports, session }
}

const css = (text: string) => ({ languageId: 'css', text, uri: '/workspace/a.css' })
const uri = 'file:///workspace/a.css'
const documentCalls = new Set(['$acceptDocumentsAndEditorsDelta', '$acceptModelChanged', '$provideCompletionItems'])

const registerCompletions = async (mainThread: Record<string, Methods>, triggerCharacters: string[] = []) => {
  await mainThread.MainThreadLanguageFeatures.$registerCompletionsProvider(
    1,
    [{ language: 'css' }],
    triggerCharacters,
    false,
    { value: 'test.x' },
  )
}

test('gives the host its extensions and workspace, and the tab list before any request', async (context) => {
  const { calls, initData, session } = await setup(context)
  assert.deepEqual(initData.extensions.activationEvents, { 'test.x': ['onLanguage:css'] })
  assert.equal(initData.workspace.name, 'workspace')
  await session.activateByEvent('onLanguage:css')
  const methods = calls.map(([method]) => method)
  assert.deepEqual(methods.slice(0, 6), [
    '$initializeTelemetryLevel',
    '$initializeConfiguration',
    '$initializeWorkspace',
    '$acceptLanguageIds',
    '$setWordDefinitions',
    '$acceptEditorTabModel',
  ])
  assert.equal(methods.at(-1), '$activateByEvent')
})

test('activates extensions for the language, for every language and after startup', async (context) => {
  const { calls, mainThread, session } = await setup(context)
  await registerCompletions(mainThread)
  await session.provideCompletions(css('a'), 1)
  await session.provideCompletions(css('ab'), 2)
  const events = calls.filter(([method]) => method === '$activateByEvent').map(([, event]) => event)
  assert.deepEqual(events, ['onLanguage:css', 'onLanguage', 'onStartupFinished'])
})

test('prefers an installed formatter, even if it registers later than the built-in one', async (context) => {
  const formatters: number[] = []
  const register = (handle: number, extensionId: string) =>
    host.mainThread.MainThreadLanguageFeatures.$registerDocumentFormattingSupport(
      handle,
      [{ language: 'css' }],
      { value: extensionId },
      extensionId,
    )
  const host = await setup(context, {
    ExtHostExtensionService: {
      async $activateByEvent(event) {
        if (event === 'onLanguage:css') {
          await register(1, 'vscode.css-language-features')
        } else if (event === 'onStartupFinished') {
          // Longer than the time without registrations after which a request continues.
          await new Promise((resolve) => setTimeout(resolve, 400))
          await register(2, 'esbenp.prettier-vscode')
        }
      },
    },
    ExtHostLanguageFeatures: {
      $provideDocumentFormattingEdits(handle) {
        formatters.push(handle)
        return [{ range: range(1, 2), text: 'b' }]
      },
    },
  })
  assert.deepEqual(await host.session.provideFormattingEdits(css('a')), [
    { endOffset: 1, inserted: 'b', startOffset: 0 },
  ])
  assert.deepEqual(formatters, [2])
})

test('sends a request only after the change it depends on, for overlapping requests', async (context) => {
  const seen: string[] = []
  let text = ''
  const { calls, mainThread, session } = await setup(context, {
    ExtHostDocuments: {
      $acceptModelChanged(_uri, { changes }) {
        for (const change of changes) {
          text = text.slice(0, change.rangeOffset) + change.text + text.slice(change.rangeOffset + change.rangeLength)
        }
      },
    },
    ExtHostLanguageFeatures: {
      async $provideCompletionItems(_handle, _uri, { column }) {
        seen.push(`${text}@${column}`)
        // Slower answers of earlier requests must not matter.
        await new Promise((resolve) => setTimeout(resolve, 30 - text.length))
        return { a: { insert: range(1, column), replace: range(1, column) }, b: [{ a: text }] }
      },
    },
  })
  await registerCompletions(mainThread)
  await session.provideCompletions(css(''), 0)
  seen.length = 0
  calls.length = 0
  const texts = Array.from({ length: 20 }, (_, index) => 'x'.repeat(index + 1))
  // Nothing waits for an earlier request.
  await Promise.all(texts.map((value) => session.provideCompletions(css(value), value.length)))
  assert.deepEqual(
    seen,
    texts.map((value) => `${value}@${value.length + 1}`),
  )
  const order = calls.filter(([method]) => documentCalls.has(method)).map(([method]) => method)
  assert.deepEqual(
    order,
    texts.flatMap(() => ['$acceptModelChanged', '$provideCompletionItems']),
  )
  const versions = calls.filter(([method]) => method === '$acceptModelChanged').map(([, , event]) => event.versionId)
  assert.deepEqual(
    versions,
    texts.map((_, index) => index + 2),
  )
})

test('converts completions to offsets of the text they were made for', async (context) => {
  const { mainThread, session } = await setup(context, {
    ExtHostLanguageFeatures: {
      $provideCompletionItems: (_handle, _uri, _position, completionContext) => ({
        a: { insert: range(3, 5), replace: range(3, 5) },
        b: [
          { a: 'b', b: 9, c: String(completionContext.triggerCharacter) },
          { a: { label: 'a' }, e: 'z', h: '${1:x}()', i: 4 },
        ],
      }),
    },
  })
  await registerCompletions(mainThread, [':'])
  const items = await session.provideCompletions(css('xy:'), 3)
  assert.deepEqual(
    items.map(({ detail, label, replacementRange, snippet }) => ({ detail, label, replacementRange, snippet })),
    [
      { detail: ':', label: 'b', replacementRange: { endOffset: 3, startOffset: 2 }, snippet: 'b' },
      { detail: undefined, label: 'a', replacementRange: { endOffset: 3, startOffset: 2 }, snippet: 'x()' },
    ],
  )
})

test('closes and saves documents in the order of the events', async (context) => {
  const { calls, mainThread, session } = await setup(context)
  await registerCompletions(mainThread)
  await session.provideCompletions(css('a'), 1)
  calls.length = 0
  session.handleFileChanges({ changed: ['/workspace/a.css'] })
  assert.deepEqual(session.retainDocuments([]), [uri])
  await session.activateByEvent('test')
  assert.deepEqual(
    calls.map(([method]) => method),
    [
      '$acceptModelSaved',
      '$onFileEvent',
      '$acceptEditorTabModel',
      '$acceptDocumentsAndEditorsDelta',
      '$activateByEvent',
    ],
  )
  assert.deepEqual(session.getReport().documents, [])
})

test('returns published diagnostics and asks for a refresh when more arrive', async (context) => {
  const { mainThread, notified, session } = await setup(context)
  const publish = (...messages: string[]) =>
    mainThread.MainThreadDiagnostics.$changeMany('x', [
      [URI.parse(uri), messages.map((message) => ({ ...range(1, 2), message, severity: 8 }))],
    ])
  const requested = session.provideDiagnostics(css('a'))
  await publish('one')
  assert.deepEqual(
    (await requested).map(({ message, type }) => [message, type]),
    [['one', 'error']],
  )
  assert.deepEqual(notified, [])
  await publish('one', 'two')
  assert.deepEqual(notified, [uri])
  // The text is the same, so this answers at once.
  assert.equal((await session.provideDiagnostics(css('a'))).length, 2)
})

test('waits for the diagnostics of the current text in each of several requests', async (context) => {
  const { mainThread, session } = await setup(context)
  const publish = (...messages: string[]) =>
    mainThread.MainThreadDiagnostics.$changeMany('x', [
      [URI.parse(uri), messages.map((message) => ({ ...range(1, 2), message, severity: 8 }))],
    ])
  const requested = session.provideDiagnostics(css('a'))
  await publish('old')
  await requested
  // Lvce Editor uses only the answer to its latest request, so that one must not be outdated.
  const requests = [session.provideDiagnostics(css('b')), session.provideDiagnostics(css('b'))]
  await publish()
  assert.deepEqual(await Promise.all(requests), [[], []])
})

test('rejects and counts calls without an implementation', async (context) => {
  const { mainThread, session } = await setup(context)
  await assert.rejects(async () => mainThread.MainThreadSCM.$registerSourceControl(1, 'x'), {
    message: 'MainThreadSCM.$registerSourceControl is not implemented by vscode-compat-worker',
  })
  await assert.rejects(
    async () => mainThread.MainThreadCommands.$executeCommand('workbench.action.unknown', []),
    /command "workbench.action.unknown" is not implemented/,
  )
  const { unimplemented } = session.getReport().calls.toJSON()
  assert.deepEqual(unimplemented, {
    'MainThreadSCM.$registerSourceControl': 1,
    'command "workbench.action.unknown"': 1,
  })
})

test('reports a provider that fails and still returns the results of the others', async (context) => {
  const { mainThread, session } = await setup(context, {
    ExtHostLanguageFeatures: {
      $provideHover(handle) {
        if (handle === 1) {
          throw new Error('broken')
        }
        return { contents: [{ value: 'text' }], id: 1 }
      },
    },
  })
  await mainThread.MainThreadLanguageFeatures.$registerHoverProvider(1, [{ language: 'css' }])
  await mainThread.MainThreadLanguageFeatures.$registerHoverProvider(2, [{ language: 'css' }])
  assert.deepEqual(await session.provideHover(css('a'), 0), { documentation: 'text', documentationFormat: 'markdown' })
  assert.match(session.getReport().errors.join(), /\$provideHover of provider 1 failed: broken/)
})
