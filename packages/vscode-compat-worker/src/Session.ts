// One running extension host: startup, the ordered path of documents and requests,
// and Lvce Editor's language feature requests.
import { ExtHostContext, MainContext, type Methods, RPCProtocol, URI } from '../../vscode-ext-host/protocol/index.js'
import { CallLog } from './CallLog.ts'
import { createConfiguration } from './Configuration.ts'
import { compareItems, type SuggestResult, toLvceCompletionItem, toLvceDiagnostic, toLvceEdits } from './Convert.ts'
import { Documents, type LvceTextDocument, type OpenDocument } from './Documents.ts'
import { createHandlers, type Invoke } from './Handlers.ts'
import { type ConnectionPort, createProtocol, performHandshake } from './HostConnection.ts'
import { registerMainThread } from './MainThread.ts'
import {
  createExtensionSnapshot,
  getExtensionId,
  getLanguageId,
  getLanguageIds,
  type InstalledExtension,
} from './Manifests.ts'
import { Markers } from './Markers.ts'
import { type Provider, type ProviderKind, Providers } from './Providers.ts'
import { mapOffset, positionAt, type TextModel } from './TextModel.ts'

export interface SessionOptions {
  readonly hostPort: ConnectionPort
  readonly services: Invoke
  readonly settings: Readonly<Record<string, unknown>>
  readonly workspaceFolder: string
  readonly vscodeVersion: string
  readonly notifyDiagnosticsChanged: (uri: string) => void
  readonly showMessage: (type: 'error' | 'info' | 'warning', message: string) => void
}

const requestTimeout = 10_000
const startupTimeout = 10_000
const diagnosticsTimeout = 5000
const diagnosticsQuietTime = 250
const reportDelay = 200

const withTimeout = async <T>(promise: Promise<T>, timeout: number, message: string): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error(message)), timeout)
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}

// Lvce Editor passes file uris or absolute paths, depending on the caller.
const normalizeUri = (uri: string): string => (uri.startsWith('/') ? URI.file(uri) : URI.parse(uri)).toString()

export class Session {
  readonly #options: SessionOptions
  readonly #log = new CallLog((message) => console.warn(message))
  readonly #markers = new Markers()
  readonly #providers = new Providers()
  readonly #errors: string[] = []
  readonly #activated: string[] = []
  readonly #activations = new Map<string, Promise<void>>()
  // Languages whose extensions are active and have had time to register providers.
  readonly #settled = new Set<string>()
  readonly #pendingDiagnostics = new Map<string, number>()
  readonly #documents: Documents
  readonly #hostProxies: Readonly<Record<string, Methods>>
  #extensions: readonly InstalledExtension[] = []
  #reportTimer: ReturnType<typeof setTimeout> | undefined

  private constructor(options: SessionOptions, rpc: RPCProtocol, extensions: readonly InstalledExtension[]) {
    this.#options = options
    this.#extensions = extensions
    this.#hostProxies = Object.fromEntries(
      Object.entries(ExtHostContext).map(([name, identifier]) => [name, rpc.getProxy(identifier)]),
    )
    this.#documents = new Documents({
      host: {
        documents: this.#hostProxies.ExtHostDocuments,
        documentsAndEditors: this.#hostProxies.ExtHostDocumentsAndEditors,
        editorTabs: this.#hostProxies.ExtHostEditorTabs,
      },
      parseUri: (uri) => URI.parse(uri),
    })
    const handlers = createHandlers({
      activateByEvent: (event) => this.activateByEvent(event),
      documents: this.#documents,
      errors: this.#errors,
      executeContributedCommand: (id, args) =>
        this.#hostProxies.ExtHostCommands.$executeContributedCommand(id, ...args),
      extensions,
      getLanguageId: (path) => getLanguageId(extensions, path),
      log: this.#log,
      markers: this.#markers,
      onActivated: (id) => {
        this.#activated.push(id)
        this.scheduleReport()
      },
      providers: this.#providers,
      services: options.services,
      showMessage: options.showMessage,
      workspaceFolder: options.workspaceFolder,
    })
    registerMainThread(rpc, MainContext, handlers, this.#log)
    this.#markers.onChange((uri) => {
      // A pending request returns the new diagnostics itself.
      if (!this.#pendingDiagnostics.get(uri) && this.#documents.get(uri)?.hasEditor) {
        options.notifyDiagnosticsChanged(uri)
      }
    })
  }

  static async create(options: SessionOptions): Promise<Session> {
    const { hostPort, services, settings, vscodeVersion, workspaceFolder } = options
    const { extensions, storagePath } = (await services('Services.initialize')) as {
      readonly extensions: readonly InstalledExtension[]
      readonly storagePath: string
    }
    const workspace = workspaceFolder
      ? { id: encodeURIComponent(workspaceFolder), name: workspaceFolder.slice(workspaceFolder.lastIndexOf('/') + 1) }
      : undefined
    const protocol = createProtocol(hostPort)
    await performHandshake(protocol, {
      autoStart: true,
      consoleForward: { includeStack: false, logNative: false },
      environment: {
        appHost: 'desktop',
        appLanguage: 'en',
        appName: 'Lvce Editor',
        appRoot: URI.file(storagePath),
        appUriScheme: 'lvce',
        globalStorageHome: URI.file(`${storagePath}/globalStorage`),
        isExtensionDevelopmentDebug: false,
        isExtensionTelemetryLoggingOnly: false,
        workspaceStorageHome: URI.file(`${storagePath}/workspaceStorage`),
      },
      extensions: createExtensionSnapshot(extensions, (path) => URI.file(path)),
      logLevel: 3,
      loggers: [],
      logsLocation: URI.file(`${storagePath}/logs`),
      parentPid: 0,
      remote: { authority: undefined, connectionData: null, isRemote: false },
      telemetryInfo: { devDeviceId: '', firstSessionDate: '', machineId: '', sessionId: '', sqmId: '' },
      uiKind: 1,
      version: vscodeVersion,
      ...(workspace && { workspace }),
    })
    const rpc = new RPCProtocol(protocol)
    const session = new Session(options, rpc, extensions)
    session.#initialize(settings, workspace)
    return session
  }

  #initialize(
    settings: Readonly<Record<string, unknown>>,
    workspace: { readonly id: string; readonly name: string } | undefined,
  ): void {
    const host = this.#hostProxies
    const manifests = this.#extensions.map(({ manifest }) => manifest)
    const { workspaceFolder } = this.#options
    host.ExtHostTelemetry.$initializeTelemetryLevel(0, false, { error: false, usage: false })
    host.ExtHostConfiguration.$initializeConfiguration(createConfiguration(manifests, settings))
    host.ExtHostWorkspace.$initializeWorkspace(
      workspace
        ? { ...workspace, folders: [{ index: 0, name: workspace.name, uri: URI.file(workspaceFolder) }] }
        : null,
      0,
      true,
    )
    host.ExtHostLanguages.$acceptLanguageIds(getLanguageIds(this.#extensions))
    // Extensions wait for the first tab list, even if it is empty.
    this.#documents.sendTabs()
    this.scheduleReport()
  }

  activateByEvent(event: string): Promise<void> {
    let activation = this.#activations.get(event)
    if (!activation) {
      activation = this.#hostProxies.ExtHostExtensionService.$activateByEvent(event, 0) as Promise<void>
      this.#activations.set(event, activation)
    }
    return activation
  }

  // The first request for a language activates its extensions and waits for their
  // providers. Later requests continue without an await, in the tick they arrived.
  #prepare(document: OpenDocument, kinds: readonly ProviderKind[]): Promise<void> | undefined {
    const { languageId } = document
    const key = `${languageId}:${kinds.join()}`
    if (this.#settled.has(key)) {
      return undefined
    }
    return (async () => {
      await Promise.all([
        this.activateByEvent(`onLanguage:${languageId}`),
        this.activateByEvent('onLanguage'),
        // Extensions like Prettier register their providers when startup has finished. Without
        // this, the first request could be answered by another extension that was faster.
        withTimeout(this.activateByEvent('onStartupFinished'), startupTimeout, 'startup is slow').catch((error) => {
          this.#errors.push(`onStartupFinished: ${error?.message || error}`)
        }),
      ])
      if (kinds.length > 0) {
        await this.#providers.waitFor(kinds, document)
      }
      this.#settled.add(key)
    })()
  }

  async #request<T>(provider: Provider, method: string, ...args: readonly unknown[]): Promise<T | undefined> {
    const id = `${method} of ${provider.extensionId ?? `provider ${provider.handle}`}`
    try {
      return await withTimeout(
        this.#hostProxies.ExtHostLanguageFeatures[method](provider.handle, ...args, noCancellation),
        requestTimeout,
        `${id} did not answer within ${requestTimeout} ms`,
      )
    } catch (error) {
      this.#errors.push(`${id} failed: ${error?.message || error}`)
      console.error(`[vscode-compat] ${id} failed: ${error?.stack || error}`)
      return undefined
    }
  }

  #sync(textDocument: LvceTextDocument): OpenDocument {
    return this.#documents.sync({ ...textDocument, uri: normalizeUri(textDocument.uri) })
  }

  // Runs a request at a position of the text it was made for. If the user typed
  // while extensions were starting, the position moves with the text.
  async #atPosition<T>(
    textDocument: LvceTextDocument,
    offset: number,
    kind: ProviderKind,
    run: (document: OpenDocument, position: ReturnType<typeof positionAt>) => Promise<T>,
  ): Promise<T> {
    const requested = this.#sync(textDocument)
    this.#documents.setActive(requested.uri)
    const preparation = this.#prepare(requested, [kind])
    if (preparation) {
      await preparation
    }
    const document = this.#documents.get(requested.uri) ?? requested
    const position = positionAt(document.model, mapOffset(requested.model, document.model, offset))
    try {
      return await run(document, position)
    } finally {
      this.scheduleReport()
    }
  }

  provideCompletions(textDocument: LvceTextDocument, offset: number) {
    return this.#atPosition(textDocument, offset, 'completion', async (document, position) => {
      const previousCharacter = document.model.lines[position.lineNumber - 1][position.column - 2]
      // Like VS Code, less specific providers are only asked if no other has a result.
      for (const group of this.#providers.getGroups('completion', document)) {
        const results = await Promise.all(
          group.map(async (provider) => {
            const context = provider.triggerCharacters.includes(previousCharacter)
              ? { triggerCharacter: previousCharacter, triggerKind: 1 }
              : { triggerKind: 0 }
            const method = '$provideCompletionItems'
            const result = await this.#request<SuggestResult>(provider, method, document.components, position, context)
            if (result?.x !== undefined) {
              this.#hostProxies.ExtHostLanguageFeatures.$releaseCompletionItems(provider.handle, result.x)
            }
            return (result?.b ?? []).map((item) => ({ defaultRange: result!.a, item }))
          }),
        )
        const items = results.flat()
        if (items.length > 0) {
          return items
            .sort((a, b) => compareItems(a.item, b.item))
            .map(({ defaultRange, item }) => toLvceCompletionItem(item, defaultRange, document.model))
        }
      }
      return []
    })
  }

  provideHover(textDocument: LvceTextDocument, offset: number) {
    return this.#atPosition(textDocument, offset, 'hover', async (document, position) => {
      const hovers = await Promise.all(
        this.#providers
          .getGroups('hover', document)
          .flat()
          .map(async (provider) => {
            const hover = await this.#request<any>(provider, '$provideHover', document.components, position, undefined)
            if (hover) {
              this.#hostProxies.ExtHostLanguageFeatures.$releaseHover(provider.handle, hover.id)
            }
            return (hover?.contents ?? []) as readonly { readonly value: string }[]
          }),
      )
      const contents = hovers
        .flat()
        .map((content) => content.value)
        .filter(Boolean)
      return contents.length > 0
        ? { documentation: contents.join('\n\n'), documentationFormat: 'markdown' as const }
        : undefined
    })
  }

  async provideFormattingEdits(textDocument: LvceTextDocument) {
    const requested = this.#sync(textDocument)
    this.#documents.setActive(requested.uri)
    const preparation = this.#prepare(requested, ['formatting', 'range-formatting'])
    if (preparation) {
      await preparation
    }
    const candidates = (['formatting', 'range-formatting'] as const).flatMap((kind) =>
      this.#providers.getGroups(kind, requested).flat(),
    )
    // VS Code asks which formatter to use if there are several. Here an installed
    // formatter wins over the built-in one, unless the setting names another.
    const preferred = this.#options.settings['editor.defaultFormatter']
    const provider =
      candidates.find((candidate) => candidate.extensionId === preferred) ??
      candidates.find((candidate) => !candidate.extensionId?.startsWith('vscode.')) ??
      candidates[0]
    this.scheduleReport()
    if (!provider) {
      return []
    }
    const options = { insertSpaces: true, tabSize: 2 }
    const { components, model } = requested
    const edits = await (provider.kind === 'formatting'
      ? this.#request<any[]>(provider, '$provideDocumentFormattingEdits', components, options)
      : this.#request<any[]>(
          provider,
          '$provideDocumentRangeFormattingEdits',
          components,
          getFullRange(model),
          options,
        ))
    // Edits for an older text would corrupt the current one.
    if (!edits || this.#documents.get(requested.uri)?.version !== requested.version) {
      return []
    }
    return toLvceEdits(edits, model)
  }

  // Lvce Editor asks for diagnostics after it opens or changes a file. The host
  // publishes them when it is done, so this waits a moment for an answer to the
  // current text. Whatever arrives later triggers a new request (see constructor).
  async provideDiagnostics(textDocument: LvceTextDocument) {
    const uri = normalizeUri(textDocument.uri)
    const before = this.#documents.get(uri)?.version
    const { promise, resolve } = Promise.withResolvers<void>()
    let quietTimer: ReturnType<typeof setTimeout> | undefined
    const removeListener = this.#markers.onChange((changed) => {
      if (changed === uri) {
        clearTimeout(quietTimer)
        quietTimer = setTimeout(resolve, diagnosticsQuietTime)
      }
    })
    this.#pendingDiagnostics.set(uri, (this.#pendingDiagnostics.get(uri) ?? 0) + 1)
    try {
      const document = this.#sync(textDocument)
      const isUnchanged = before === document.version && this.#markers.hasPublished(uri)
      const preparation = this.#prepare(document, [])
      if (preparation) {
        await preparation
      }
      if (!isUnchanged) {
        const timer = setTimeout(resolve, diagnosticsTimeout)
        await promise
        clearTimeout(timer)
      }
      return this.#markers.get(uri).map(toLvceDiagnostic)
    } finally {
      removeListener()
      clearTimeout(quietTimer)
      this.#pendingDiagnostics.set(uri, this.#pendingDiagnostics.get(uri)! - 1)
      this.scheduleReport()
    }
  }

  // Lvce Editor's file events: saved files, and files changed on disk.
  handleFileChanges({
    changed = [],
    deleted = [],
    renamed = [],
  }: {
    readonly changed?: readonly string[]
    readonly deleted?: readonly string[]
    readonly renamed?: readonly (readonly [string, string])[]
  }): void {
    const toComponents = (uri: string) => URI.parse(normalizeUri(uri))
    for (const uri of changed) {
      this.#documents.save(normalizeUri(uri))
    }
    for (const uri of [...deleted, ...renamed.map(([from]) => from)]) {
      this.#documents.close(normalizeUri(uri))
    }
    this.#hostProxies.ExtHostFileSystemEventService.$onFileEvent({
      changed: changed.map(toComponents),
      created: renamed.map(([, to]) => toComponents(to)),
      deleted: [...deleted, ...renamed.map(([from]) => from)].map(toComponents),
    })
    this.scheduleReport()
  }

  // Lvce Editor does not report closed editors. The bridge sends the open ones.
  retainDocuments(uris: readonly string[]): readonly string[] {
    const closed = this.#documents.retain(uris.map(normalizeUri))
    if (closed.length > 0) {
      this.scheduleReport()
    }
    return closed
  }

  getReport() {
    return {
      activated: [...this.#activated].sort(),
      calls: this.#log,
      documents: this.#documents.getAll().map(({ languageId, uri, version }) => ({ languageId, uri, version })),
      errors: this.#errors,
      extensions: this.#extensions.map(({ manifest }) => `${getExtensionId(manifest)}@${manifest.version}`).sort(),
      providers: this.#providers.size,
      worker: globalThis.constructor?.name,
    }
  }

  // Written to disk because nothing in Lvce Editor shows it. Tests read it.
  scheduleReport(): void {
    this.#reportTimer ??= setTimeout(() => {
      this.#reportTimer = undefined
      this.#options.services('Services.writeReport', JSON.parse(JSON.stringify(this.getReport()))).catch((error) => {
        console.error(`[vscode-compat] failed to write the report: ${error}`)
      })
    }, reportDelay)
  }
}

const getFullRange = (model: TextModel) => ({
  endColumn: model.lines.at(-1)!.length + 1,
  endLineNumber: model.lines.length,
  startColumn: 1,
  startLineNumber: 1,
})

// The host's provider methods expect a token. VS Code's rpc protocol recognizes this
// shape and creates a token on the other side.
const noCancellation = {
  isCancellationRequested: false,
  onCancellationRequested: () => ({ dispose() {} }),
}
