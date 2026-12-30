// One running extension host: startup, the ordered path of documents and requests,
// and Lvce Editor's language feature requests.
import { ExtHostContext, MainContext, type Methods, RPCProtocol, URI } from '../../vscode-ext-host/protocol/index.js'
import { CallLog } from './CallLog.ts'
import { createConfiguration } from './Configuration.ts'
import {
  compareItems,
  decodeEntities,
  type SuggestResult,
  toLvceCompletionItem,
  toLvceDiagnostic,
  toLvceEdits,
  toLvceSignatureHelp,
  toLvceSymbol,
} from './Convert.ts'
import { Documents, type LvceTextDocument, type OpenDocument } from './Documents.ts'
import { type ActiveEditor, Editor, collapseBlock, toEditorLocation, toOffsetEdits, toSelection } from './Editor.ts'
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
import { detectIndentation } from './Indentation.ts'
import { Markers } from './Markers.ts'
import { type Provider, type ProviderKind, Providers } from './Providers.ts'
import { getSnippetCompletions, getSnippets } from './Snippets.ts'
import { createTextModel, mapOffset, positionAt, type Range, type TextModel } from './TextModel.ts'

export interface SessionOptions {
  // Functions of the bridge that need Lvce Editor, such as its quick pick.
  readonly bridge: Invoke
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
const languageAliases: Readonly<Record<string, string>> = { jsx: 'javascriptreact' }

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
  readonly #editor: Editor
  // The form in which Lvce Editor sent the uri of a document. Its answers must use the same.
  readonly #editorUris = new Map<string, string>()
  readonly #hostProxies: Readonly<Record<string, Methods>>
  #extensions: readonly InstalledExtension[] = []
  #reportTimer: ReturnType<typeof setTimeout> | undefined
  #settings: Readonly<Record<string, unknown>>

  private constructor(options: SessionOptions, rpc: RPCProtocol, extensions: readonly InstalledExtension[]) {
    this.#options = options
    this.#extensions = extensions
    this.#settings = options.settings
    this.#hostProxies = Object.fromEntries(
      Object.entries(ExtHostContext).map(([name, identifier]) => [name, rpc.getProxy(identifier)]),
    )
    this.#documents = new Documents({
      host: {
        documents: this.#hostProxies.ExtHostDocuments,
        documentsAndEditors: this.#hostProxies.ExtHostDocumentsAndEditors,
        editors: this.#hostProxies.ExtHostEditors,
        editorTabs: this.#hostProxies.ExtHostEditorTabs,
      },
      parseUri: (uri) => URI.parse(uri),
    })
    this.#editor = new Editor({
      documents: this.#documents,
      editor: options.bridge,
      extensions,
      getLanguageId: (path) => getLanguageId(extensions, path),
      services: options.services,
      toEditorUri: (uri) => this.#toEditorUri(uri),
      workspaceFolder: options.workspaceFolder,
    })
    const handlers = createHandlers({
      activateByEvent: (event) => this.activateByEvent(event),
      bridge: options.bridge,
      documents: this.#documents,
      editor: this.#editor,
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
      quickInputHost: this.#hostProxies.ExtHostQuickOpen,
      services: options.services,
      showMessage: options.showMessage,
      updateSetting: (key, value) => this.#updateSetting(key, value),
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
    host.ExtHostLanguageFeatures.$setWordDefinitions(
      this.#extensions.flatMap(({ wordDefinitions = [] }) => wordDefinitions),
    )
    // Extensions wait for the first tab list, even if it is empty.
    this.#documents.sendTabs()
    this.scheduleReport()
  }

  #updateSetting(key: string, value: unknown): void {
    this.#settings = { ...this.#settings, [key]: value }
    const manifests = this.#extensions.map(({ manifest }) => manifest)
    this.#hostProxies.ExtHostConfiguration.$acceptConfigurationChanged(createConfiguration(manifests, this.#settings), {
      keys: [key],
      overrides: [],
    })
  }

  #toEditorUri(uri: string): string {
    const known = this.#editorUris.get(uri)
    if (known) {
      return known
    }
    const usesPaths = [...this.#editorUris.values()].some((editorUri) => editorUri.startsWith('/'))
    return usesPaths ? URI.parse(uri).fsPath : uri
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
      // Extensions without code, for example with snippets only, never register one.
      if (kinds.length > 0 && this.#extensions.some(({ manifest }) => manifest.main || manifest.browser)) {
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
    const uri = normalizeUri(textDocument.uri)
    this.#editorUris.set(uri, textDocument.uri)
    const languageId = languageAliases[textDocument.languageId] ?? textDocument.languageId
    return this.#documents.sync({ ...textDocument, languageId, uri })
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
    const currentOffset = mapOffset(requested.model, document.model, offset)
    const position = positionAt(document.model, currentOffset)
    if (kind !== 'hover') {
      this.#documents.setSelections(document.uri, [toSelection(document.model, currentOffset)])
    }
    try {
      return await run(document, position)
    } finally {
      this.scheduleReport()
    }
  }

  provideCompletions(textDocument: LvceTextDocument, offset: number) {
    return this.#atPosition(textDocument, offset, 'completion', async (document, position) => {
      const snippets = getSnippetCompletions(
        getSnippets(this.#extensions, document.languageId),
        document,
        position,
        this.#options.workspaceFolder,
      )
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
          const completions = items
            .sort((a, b) => compareItems(a.item, b.item))
            .map(({ defaultRange, item }) => toLvceCompletionItem(item, defaultRange, document, position))
          return [...completions, ...snippets]
        }
      }
      return snippets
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
        ? { documentation: decodeEntities(contents.join('\n\n')), documentationFormat: 'markdown' as const }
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
    const { components, model } = requested
    const options = detectIndentation(model.lines)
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

  // Files that no editor shows are read from disk.
  async #readModel(uri: string): Promise<TextModel | undefined> {
    const document = this.#documents.get(uri)
    if (document) {
      return document.model
    }
    const { error, value } = await this.#options.services('Services.readFile', URI.parse(uri).fsPath)
    return error ? undefined : createTextModel(new TextDecoder().decode(value))
  }

  async #provideLocations(
    textDocument: LvceTextDocument,
    offset: number,
    kind: ProviderKind,
    method: string,
    ...args: readonly unknown[]
  ) {
    return this.#atPosition(textDocument, offset, kind, async (document, position) => {
      const results = await Promise.all(
        this.#providers
          .getGroups(kind, document)
          .flat()
          .map((provider) => this.#request<any[]>(provider, method, document.components, position, ...args)),
      )
      const locations = await Promise.all(
        results
          .flatMap((result) => result ?? [])
          .map(async (location: { range: Range; targetSelectionRange?: Range; uri: any }) => {
            const uri = URI.revive(location.uri).toString()
            const model = await this.#readModel(uri)
            const range = location.targetSelectionRange ?? location.range
            return model && toEditorLocation(this.#toEditorUri(uri), range, model)
          }),
      )
      return locations.filter((location) => location !== undefined)
    })
  }

  async provideDefinition(textDocument: LvceTextDocument, offset: number) {
    const [location] = await this.#provideLocations(textDocument, offset, 'definition', '$provideDefinition')
    return location && collapseBlock(location)
  }

  async provideTypeDefinition(textDocument: LvceTextDocument, offset: number) {
    const [location] = await this.#provideLocations(textDocument, offset, 'type-definition', '$provideTypeDefinition')
    return location && collapseBlock(location)
  }

  provideImplementations(textDocument: LvceTextDocument, offset: number) {
    return this.#provideLocations(textDocument, offset, 'implementation', '$provideImplementation')
  }

  provideReferences(textDocument: LvceTextDocument, offset: number) {
    const context = { includeDeclaration: true }
    return this.#provideLocations(textDocument, offset, 'reference', '$provideReferences', context)
  }

  prepareRename(textDocument: LvceTextDocument, offset: number) {
    return this.#atPosition(textDocument, offset, 'rename', async (document) => ({
      canRename: this.#providers.getGroups('rename', document).length > 0,
    }))
  }

  provideRename(textDocument: LvceTextDocument, offset: number, newName: string) {
    return this.#atPosition(textDocument, offset, 'rename', async (document, position) => {
      for (const provider of this.#providers.getGroups('rename', document).flat()) {
        const method = '$provideRenameEdits'
        const result = await this.#request<any>(provider, method, document.components, position, newName)
        if (result?.rejectReason) {
          this.#options.showMessage('error', result.rejectReason)
          return { canRename: false, edits: [] }
        }
        if (result?.edits.length > 0) {
          return { canRename: true, edits: await this.#toWorkspaceEdits(result.edits) }
        }
      }
      return { canRename: false, edits: [] }
    })
  }

  // Lvce Editor's workspace edits: offsets in the current text of each file.
  async #toWorkspaceEdits(edits: readonly any[]) {
    const editsByUri = Map.groupBy(
      edits.filter((edit) => edit.textEdit),
      (edit) => URI.revive(edit.resource).toString(),
    )
    const result = await Promise.all(
      [...editsByUri].map(async ([uri, fileEdits]) => {
        const model = await this.#readModel(uri)
        const offsetEdits = model
          ? toOffsetEdits(
              fileEdits.map((edit) => edit.textEdit),
              model,
            )
          : []
        return {
          edits: offsetEdits.map(({ endOffset, inserted, startOffset }) => ({
            deleted: endOffset - startOffset,
            inserted,
            offset: startOffset,
          })),
          uri: this.#toEditorUri(uri),
        }
      }),
    )
    return result.filter(({ edits }) => edits.length > 0)
  }

  // Only actions whose edits stay in this file. Lvce Editor cannot run the command of an action.
  provideCodeActions(textDocument: LvceTextDocument, offset: number) {
    return this.#atPosition(textDocument, offset, 'code-action', async (document, position) => {
      const range = {
        endColumn: position.column,
        endLineNumber: position.lineNumber,
        startColumn: position.column,
        startLineNumber: position.lineNumber,
      }
      // The whole range of a problem at the cursor, as VS Code's light bulb does.
      const marker = this.#markers
        .get(document.uri)
        .find((candidate) => isInside(candidate, position.lineNumber, position.column))
      const context = { trigger: 1 }
      const lists = await Promise.all(
        this.#providers
          .getGroups('code-action', document)
          .flat()
          .map(async (provider) => {
            const method = '$provideCodeActions'
            const list = await this.#request<any>(provider, method, document.components, marker ?? range, context)
            const actions = await Promise.all(
              (list?.actions ?? []).map(async (action: any) => {
                if (action.edit || action.disabled || !action.cacheId) {
                  return action
                }
                const resolved = await this.#request<any>(provider, '$resolveCodeAction', action.cacheId)
                return { ...action, edit: resolved?.edit }
              }),
            )
            if (list) {
              this.#hostProxies.ExtHostLanguageFeatures.$releaseCodeActions(provider.handle, list.cacheId)
            }
            return actions
          }),
      )
      return lists.flat().flatMap((action) => {
        const edits: readonly any[] = action.edit?.edits ?? []
        const isLocal = edits.every((edit) => edit.textEdit && URI.revive(edit.resource).toString() === document.uri)
        if (action.disabled || edits.length === 0 || !isLocal) {
          return []
        }
        return [
          {
            edits: toOffsetEdits(
              edits.map((edit) => edit.textEdit),
              document.model,
            ),
            kind: action.kind ?? '',
            name: action.title,
          },
        ]
      })
    })
  }

  provideSignatureHelp(textDocument: LvceTextDocument, offset: number) {
    return this.#atPosition(textDocument, offset, 'signature-help', async (document, position) => {
      const context = { isRetrigger: false, triggerKind: 1 }
      for (const provider of this.#providers.getGroups('signature-help', document).flat()) {
        const method = '$provideSignatureHelp'
        const help = await this.#request<any>(provider, method, document.components, position, context)
        if (help) {
          this.#hostProxies.ExtHostLanguageFeatures.$releaseSignatureHelp(provider.handle, help.id)
          return toLvceSignatureHelp(help)
        }
      }
      return undefined
    })
  }

  async provideDocumentSymbols(textDocument: LvceTextDocument) {
    return this.#atPosition(textDocument, 0, 'document-symbol', async (document) => {
      const [provider] = this.#providers.getGroups('document-symbol', document).flat()
      const symbols = provider && (await this.#request<any[]>(provider, '$provideDocumentSymbols', document.components))
      return (symbols ?? []).map((symbol) => toLvceSymbol(symbol, document.model))
    })
  }

  // Runs a command of an extension from Lvce Editor's command palette.
  async executeCommand(id: string, active: ActiveEditor | undefined): Promise<unknown> {
    if (active) {
      this.#editorUris.set(normalizeUri(active.uri), active.uri)
      const uri = this.#editor.accept(active)
      await this.#prepare(this.#documents.get(uri)!, [])
    }
    try {
      await this.activateByEvent(`onCommand:${id}`)
      return await this.#hostProxies.ExtHostCommands.$executeContributedCommand(id)
    } catch (error) {
      this.#errors.push(`command ${id} failed: ${error?.message || error}`)
      this.#options.showMessage('error', error?.message || String(error))
      return undefined
    } finally {
      this.scheduleReport()
    }
  }

  // Extensions that do not wait for a language, for example to show a status bar entry.
  async startup(): Promise<void> {
    await this.activateByEvent('*')
    const events = this.#extensions.flatMap(({ manifest }) => manifest.activationEvents ?? [])
    const patterns = events.filter((event: string) => event.startsWith('workspaceContains:'))
    for (const event of new Set<string>(patterns)) {
      const include = event.slice('workspaceContains:'.length)
      const folder = this.#options.workspaceFolder
      const files = folder ? await this.#options.services('Services.findFiles', { folder, include, maxResults: 1 }) : []
      if (files?.length > 0) {
        await this.activateByEvent(event)
      }
    }
    await this.activateByEvent('onStartupFinished')
    this.scheduleReport()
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
    // Another request still waits for the diagnostics of this text, so the known ones are older.
    const isWaiting = Boolean(this.#pendingDiagnostics.get(uri))
    this.#pendingDiagnostics.set(uri, (this.#pendingDiagnostics.get(uri) ?? 0) + 1)
    try {
      const document = this.#sync(textDocument)
      const isUnchanged = before === document.version && !isWaiting && this.#markers.hasPublished(uri)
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

const isInside = (range: Range, line: number, column: number): boolean => {
  const isAfterStart = range.startLineNumber < line || (range.startLineNumber === line && range.startColumn <= column)
  const isBeforeEnd = range.endLineNumber > line || (range.endLineNumber === line && range.endColumn >= column)
  return isAfterStart && isBeforeEnd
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
