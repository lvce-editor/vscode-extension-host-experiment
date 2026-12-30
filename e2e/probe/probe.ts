// Runs the cases of one extension against the extension host without a UI, or shows
// what the host answers for a file. Run it without network access (probe.sh).
//   node probe.ts <id> [filter]                      the cases of e2e/extensions/<id>.ts
//   node probe.ts <id> --explore <cases.json>        [{ file, text, settings, files, command, answers }]
import { mkdir, mkdtemp, readdir, readFile, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { getCommands, getLanguages } from '../../packages/vscode-compat-bridge/src/Contributions.ts'
import coreLanguages from '../../packages/vscode-compat-bridge/src/coreLanguages.json' with { type: 'json' }
import { applyOffsetEdits } from '../../packages/vscode-compat-worker/src/Editor.ts'
import { createTextModel, positionAt } from '../../packages/vscode-compat-worker/src/TextModel.ts'
import { readExtensions } from '../../packages/vscode-ext-host/src/Extensions.ts'
import { root } from '../../scripts/Config.ts'
import { type ExtensionSuite, parseMarkedText, type TextCase } from '../ExtensionSuite.ts'
import { startHeadlessHost } from './HeadlessHost.ts'

const [id, ...args] = process.argv.slice(2)
const extensionsPath = join(root, '.tmp/suites', id, 'extensions')
const isExploring = args[0] === '--explore'
const exit = process.exit.bind(process)

const loadCases = async (): Promise<{ cases: readonly any[]; suite: Partial<ExtensionSuite> }> => {
  if (isExploring) {
    return { cases: JSON.parse(await readFile(args[1], 'utf8')), suite: {} }
  }
  const { suite } = await import(pathToFileURL(join(root, 'e2e/extensions', `${id}.ts`)).href)
  return { cases: suite.tests.filter((test: TextCase) => test.name.includes(args[0] ?? '')), suite }
}

const { cases, suite } = await loadCases()
const folder = await mkdtemp(join(tmpdir(), 'probe-'))
process.env.XDG_DATA_HOME = join(folder, 'data')
const workspace = join(folder, 'workspace')
await mkdir(workspace, { recursive: true })

const write = async (files: Readonly<Record<string, string>>): Promise<void> => {
  for (const [name, content] of Object.entries(files)) {
    await mkdir(dirname(join(workspace, name)), { recursive: true })
    await writeFile(join(workspace, name), content)
  }
}
await write(suite.files ?? {})
for (const testCase of cases) {
  await write({ ...testCase.files, ...(testCase.file && { [testCase.file]: parseMarkedText(testCase.text).text }) })
}
for (const name of [...(suite.packages ?? []), ...(cases[0]?.packages ?? [])]) {
  await mkdir(dirname(join(workspace, 'node_modules', name)), { recursive: true })
  await symlink(join(root, 'node_modules', name), join(workspace, 'node_modules', name))
}
const settings = Object.assign({}, suite.settings, ...cases.map((testCase) => testCase.settings ?? {}))
const consoleError = console.error
const logs: string[] = []
for (const method of ['log', 'info', 'warn', 'error'] as const) {
  console[method] = (...values: unknown[]) => void logs.push(values.map(String).join(' '))
}
const print = (text: string): void => void process.stdout.write(`${text}\n`)
process.on('uncaughtException', (error) => logs.push(`uncaught ${error.stack}`))
process.on('unhandledRejection', (error: any) => logs.push(`unhandled ${error?.stack ?? error}`))

const host = await startHeadlessHost(extensionsPath, workspace, settings)
const { session } = host
const installed = await readExtensions(extensionsPath)
const commands = getCommands(installed.map(({ manifest }) => manifest))
await Promise.race([session.startup(), new Promise((resolve) => setTimeout(resolve, 15_000))])

const retry = async (run: () => Promise<string | undefined>, timeout: number): Promise<string | undefined> => {
  const deadline = Date.now() + timeout
  for (;;) {
    const problem = await run()
    if (!problem || Date.now() > deadline) {
      return problem
    }
    await new Promise((resolve) => setTimeout(resolve, 700))
  }
}

// As in Lvce Editor: the file name, then the last extension, then the last two.
const languages = new Map<string, string>(
  [
    ...getLanguages(installed.map(({ manifest }) => manifest)).flatMap(({ extensions = [], fileNames = [], id }) =>
      [...extensions, ...fileNames].map((key) => [key, id]),
    ),
    ...Object.entries(coreLanguages),
  ].map(([key, id]) => [key.toLowerCase(), id]),
)
const getLanguage = (file: string): string => {
  const name = file.slice(file.lastIndexOf('/') + 1).toLowerCase()
  const parts = name.split('.')
  const candidates = [name, `.${parts.at(-1)}`, `.${parts.slice(-2).join('.')}`]
  return candidates.map((candidate) => languages.get(candidate)).find(Boolean) ?? 'unknown'
}

const short = (value: unknown, length = 1200): string => {
  const text = typeof value === 'string' ? value : (JSON.stringify(value) ?? 'undefined')
  return text.length > length ? `${text.slice(0, length)}… (${text.length})` : text
}

const createDocument = (file: string, marked: string) => {
  const { endOffset, startOffset, text } = parseMarkedText(marked)
  const uri = join(workspace, file)
  const model = createTextModel(text)
  const start = positionAt(model, startOffset)
  const end = positionAt(model, endOffset)
  const selections = [start.lineNumber - 1, start.column - 1, end.lineNumber - 1, end.column - 1]
  const document = { languageId: getLanguage(file), text, uri }
  host.editor.active = { ...document, selections }
  return { document, offset: endOffset }
}

const execute = async (command: string, answers: readonly string[] = []): Promise<void> => {
  const match = commands.find(({ label }) => label === command)
  if (!match) {
    throw new Error(`no command "${command}" in ${commands.map(({ label }) => label).join(' | ')}`)
  }
  host.answers.splice(0, Infinity, ...answers)
  host.messages.length = 0
  host.prompts.length = 0
  await Promise.race([
    session.executeCommand(match.id, host.editor.active),
    new Promise((resolve) => setTimeout(resolve, 15_000)),
  ])
}

const check = async (testCase: TextCase, timeout: number): Promise<string | undefined> => {
  const { document, offset } = createDocument(testCase.file, testCase.text)
  const diagnostics = async () => (await session.provideDiagnostics(document)).map(({ message }) => message)
  switch (testCase.kind) {
    case 'clean':
      return retry(async () => {
        const { text } = document
        const messages = await session.provideDiagnostics({
          ...document,
          text: text.slice(0, offset) + testCase.mistake + text.slice(offset),
        })
        const rest = await diagnostics()
        return messages.length > 0 && rest.length === 0 ? undefined : short({ messages, rest })
      }, timeout)
    case 'code-action':
      return retry(async () => {
        await session.provideDiagnostics(document)
        const actions = await session.provideCodeActions(document, offset)
        const action = actions.find(({ name }) => name === testCase.action)
        const result = action && applyOffsetEdits(document.text, action.edits)
        return result === testCase.result ? undefined : short(result ?? actions.map(({ name }) => name))
      }, timeout)
    case 'command': {
      if (session) {
        await execute(testCase.command, testCase.answers)
      }
      const problem = await retry(async () => {
        const { messages, prompts } = host
        const isShown = !testCase.notification || messages.some((text) => text.includes(testCase.notification!))
        const text = host.editor.active?.text
        return isShown && (testCase.result === undefined || text === testCase.result)
          ? undefined
          : short({ messages, prompts, text })
      }, 3000)
      return problem
    }
    case 'completion':
      return retry(async () => {
        const items = await session.provideCompletions(document, offset)
        const item = items.find(({ label }) => label === testCase.label)
        if (!item) {
          return short(items.map(({ label }) => label))
        }
        const { endOffset, startOffset } = item.replacementRange
        const result = applyOffsetEdits(document.text, [{ endOffset, inserted: item.snippet, startOffset }])
        return testCase.result === undefined || result === testCase.result ? undefined : short(result)
      }, timeout)
    case 'definition':
      return retry(async () => {
        const definition = await session.provideDefinition(document, offset)
        if (!definition) {
          return 'no definition'
        }
        const line = (await readFile(definition.uri, 'utf8')).split('\n')[definition.startRowIndex]
        const isFile = definition.uri === join(workspace, testCase.targetFile ?? testCase.file)
        return isFile && line === testCase.targetLine ? undefined : short({ line, uri: definition.uri })
      }, timeout)
    case 'diagnostic':
      return retry(async () => {
        const messages = await diagnostics()
        return messages.some((message) => message.includes(testCase.message)) ? undefined : short(messages)
      }, timeout)
    case 'format':
      return retry(async () => {
        const text = applyOffsetEdits(
          document.text,
          [...(await session.provideFormattingEdits(document))].sort((a, b) => a.startOffset - b.startOffset),
        )
        return text === testCase.result ? undefined : short(text)
      }, timeout)
    case 'hover':
      return retry(async () => {
        const hover = await session.provideHover(document, offset)
        return hover?.documentation.includes(testCase.message) ? undefined : short(hover?.documentation ?? 'no hover')
      }, timeout)
    case 'references':
      return retry(async () => {
        const references = await session.provideReferences(document, offset)
        return references.length === testCase.count ? undefined : short(references)
      }, timeout)
    case 'rename':
      return retry(async () => {
        const { edits } = await session.provideRename(document, offset, testCase.newName)
        const own = edits.find(({ uri }) => uri === document.uri)?.edits ?? []
        const text = applyOffsetEdits(
          document.text,
          own.map(({ deleted, inserted, offset: start }) => ({
            endOffset: start + deleted,
            inserted,
            startOffset: start,
          })),
        )
        return text === testCase.result ? undefined : short(text)
      }, timeout)
    case 'status-bar':
      return retry(async () => {
        await session.provideDiagnostics(document)
        const items = [...host.statusBar.values()].map(({ text }) => text)
        return items.some((text) => text.includes(testCase.item)) ? undefined : short(items)
      }, timeout)
  }
}

const explore = async ({ answers, command, file, only, rename, text }: any): Promise<void> => {
  const { document, offset } = createDocument(file, text)
  print(`\n## ${file} (${document.languageId}) ${JSON.stringify(text)}${command ? ` ${command}` : ''}`)
  if (command) {
    await execute(command, answers)
    await new Promise((resolve) => setTimeout(resolve, 500))
    print(`  text ${JSON.stringify(host.editor.active?.text)}`)
    print(`  messages ${short(host.messages)} prompts ${short(host.prompts)}`)
    return
  }
  // At the same time: each kind of feature that no extension has takes a few seconds.
  const sections: Record<string, () => Promise<readonly string[]>> = {
    diagnostics: async () => {
      let messages: readonly any[] = []
      await retry(async () => {
        messages = await session.provideDiagnostics(document)
        return messages.length > 0 ? undefined : 'none'
      }, 4000)
      return [short(messages.map((item) => `${item.type} ${item.rowIndex}:${item.columnIndex} ${item.message}`))]
    },
    completions: async () => {
      const items = await session.provideCompletions(document, offset)
      return [
        `${items.length} ${short(
          items.map(({ label }) => label),
          1500,
        )}`,
        short(items.slice(0, 3), 700),
      ]
    },
    hover: async () => [short((await session.provideHover(document, offset))?.documentation ?? 'none', 600)],
    format: async () => {
      const edits = [...(await session.provideFormattingEdits(document))]
      edits.sort((left, right) => left.startOffset - right.startOffset)
      return [edits.length > 0 ? JSON.stringify(applyOffsetEdits(document.text, edits)) : 'none']
    },
    definition: async () => [short(await session.provideDefinition(document, offset), 300)],
    references: async () => [String((await session.provideReferences(document, offset)).length)],
    signature: async () => [short(await session.provideSignatureHelp(document, offset), 500)],
    symbols: async () => [
      short(
        (await session.provideDocumentSymbols(document)).map((symbol: any) => symbol.name),
        300,
      ),
    ],
    ...(rename && { rename: async () => [short(await session.provideRename(document, offset, rename), 500)] }),
  }
  const names = Object.keys(sections).filter((name) => !only || only.includes(name))
  const results = await Promise.all(names.map((name) => sections[name]()))
  // Code actions need the diagnostics.
  const actions = !only || only.includes('actions') ? await session.provideCodeActions(document, offset) : []
  for (const [index, name] of names.entries()) {
    print(`  ${name} ${results[index].join('\n    ')}`)
  }
  print(
    `  actions ${short(
      actions.map((action) => [action.name, applyOffsetEdits(document.text, action.edits)]),
      1500,
    )}`,
  )
}

let failed = 0
for (const testCase of cases) {
  if (isExploring) {
    await explore(testCase).catch((error) => print(`  failed: ${error.stack}`))
    continue
  }
  if (testCase.kind === 'color-theme' || testCase.kind === 'icon-theme') {
    continue
  }
  const start = Date.now()
  const problem = await check(testCase, 12_000).catch((error) => `threw ${error.message}`)
  failed += problem ? 1 : 0
  print(`${problem ? '✗' : '✓'} ${testCase.name} (${Date.now() - start}ms)${problem ? `\n    got ${problem}` : ''}`)
}
const report = JSON.parse(JSON.stringify(session.getReport()))
if (isExploring || failed > 0) {
  print(`\nactivated ${report.activated} providers ${report.providers}`)
  print(
    `commands ${short(
      commands.map(({ label }) => label),
      1500,
    )}`,
  )
  print(`status bar ${short([...host.statusBar.values()].map(({ text }) => text))}`)
  print(`messages ${short(host.messages)}`)
}
print(`unimplemented ${short(report.calls.unimplemented)}`)
print(`errors ${short([...new Set(report.errors)], 1500)}`)
if (process.env.PROBE_LOGS) {
  // Output channels of the extensions.
  for (const entry of await readdir('/tmp', { recursive: true, withFileTypes: true })) {
    if (entry.isFile() && entry.name.endsWith('.log')) {
      print(`\n${entry.name}\n${(await readFile(join(entry.parentPath, entry.name), 'utf8')).slice(-6000)}`)
    }
  }
  print(logs.join('\n').slice(-6000))
}
void consoleError
exit(failed > 0 ? 1 : 0)
