// Implementations of the MainThread* methods. Everything that is not here is either
// listed in AcceptedMethods.ts or fails with a NotImplementedError.
import { type Methods, URI, type UriComponents, VSBuffer } from '../../vscode-ext-host/protocol/index.js'
import type { CallLog } from './CallLog.ts'
import { type Documents, getEditorId, getEditorUri } from './Documents.ts'
import type { Editor } from './Editor.ts'
import type { MainThreadHandlers } from './MainThread.ts'
import type { Markers } from './Markers.ts'
import type { ProviderKind, Providers } from './Providers.ts'
import type { InstalledExtension } from './Manifests.ts'
import { createQuickInputHandlers } from './QuickInput.ts'
import { StatusBar } from './StatusBar.ts'

export type Invoke = (method: string, ...args: readonly unknown[]) => Promise<any>

export interface HandlerContext {
  readonly activateByEvent: (event: string) => Promise<void>
  readonly documents: Documents
  readonly editor: Editor
  readonly errors: string[]
  readonly executeContributedCommand: (id: string, args: readonly unknown[]) => Promise<unknown>
  readonly extensions: readonly InstalledExtension[]
  readonly getLanguageId: (path: string) => string
  readonly log: CallLog
  readonly markers: Markers
  readonly onActivated: (extensionId: string) => void
  readonly providers: Providers
  // Calls a function of the bridge, which has access to Lvce Editor.
  readonly bridge: Invoke
  readonly quickInputHost: Methods
  readonly services: Invoke
  readonly showMessage: (type: 'error' | 'info' | 'warning', message: string) => void
  readonly updateSetting: (key: string, value: unknown) => void
  readonly workspaceFolder: string
}

const reviveUri = (uri: UriComponents): string => URI.revive(uri).toString()

const createFileHandlers = (services: Invoke, log: CallLog) => {
  const getPath = (uri: UriComponents): string => {
    if (uri.scheme !== 'file') {
      return log.fail(`file system "${uri.scheme}"`)
    }
    return URI.revive(uri).fsPath
  }
  const call = async (method: string, ...args: readonly unknown[]): Promise<any> => {
    const { error, value } = await services(method, ...args)
    if (error) {
      // The host maps the name back to a vscode.FileSystemError.
      throw Object.assign(new Error(error.message), { name: error.name })
    }
    return value
  }
  return {
    $copy: async (from: UriComponents, to: UriComponents, { overwrite = false }: { overwrite?: boolean } = {}) =>
      call('Services.copy', getPath(from), getPath(to), overwrite),
    $delete: async (uri: UriComponents, { recursive = false }: { recursive?: boolean } = {}) =>
      call('Services.delete', getPath(uri), recursive),
    $mkdir: async (uri: UriComponents) => call('Services.mkdir', getPath(uri)),
    $readFile: async (uri: UriComponents) => VSBuffer.wrap(await call('Services.readFile', getPath(uri))),
    $readdir: async (uri: UriComponents) => call('Services.readDirectory', getPath(uri)),
    $rename: async (from: UriComponents, to: UriComponents) => call('Services.rename', getPath(from), getPath(to)),
    $stat: async (uri: UriComponents) => call('Services.stat', getPath(uri)),
    $writeFile: async (uri: UriComponents, content: VSBuffer) =>
      call('Services.writeFile', getPath(uri), content.buffer),
  }
}

const createLanguageFeatureHandlers = (providers: Providers) => {
  const register =
    (kind: ProviderKind) =>
    (handle: number, selector: any): void => {
      providers.register({ handle, kind, selector: Array.isArray(selector) ? selector : [], triggerCharacters: [] })
    }
  // Lvce Editor shows no results of these yet, but the registrations are kept, so
  // that the report tells which features extensions offer.
  const other = register('other')
  return {
    $registerCallHierarchyProvider: other,
    $registerCodeActionSupport: register('code-action'),
    $registerCodeLensSupport: other,
    $registerCompletionsProvider(
      handle: number,
      selector: any,
      triggerCharacters: readonly string[],
      _supportsResolve: boolean,
      extensionId: { value: string },
    ) {
      providers.register({
        extensionId: extensionId.value,
        handle,
        kind: 'completion',
        selector,
        triggerCharacters,
      })
    },
    $registerDeclarationSupport: other,
    $registerDefinitionSupport: register('definition'),
    $registerDocumentColorProvider: other,
    $registerDocumentFormattingSupport(handle: number, selector: any, extensionId: { value: string }) {
      providers.register({
        extensionId: extensionId.value,
        handle,
        kind: 'formatting',
        selector,
        triggerCharacters: [],
      })
    },
    $registerDocumentHighlightProvider: other,
    $registerDocumentOnDropEditProvider: other,
    $registerDocumentLinkProvider: other,
    $registerDocumentRangeSemanticTokensProvider: other,
    $registerDocumentSemanticTokensProvider: other,
    $registerDocumentSymbolProvider: register('document-symbol'),
    $registerFoldingRangeProvider: other,
    $registerHoverProvider: register('hover'),
    $registerImplementationSupport: register('implementation'),
    $registerInlayHintsProvider: other,
    $registerLinkedEditingRangeProvider: other,
    $registerMultiDocumentHighlightProvider: other,
    $registerNavigateTypeSupport: (handle: number) => other(handle, []),
    $registerOnTypeFormattingSupport: other,
    $registerPasteEditProvider: other,
    $registerRangeFormattingSupport(handle: number, selector: any, extensionId: { value: string }) {
      providers.register({
        extensionId: extensionId.value,
        handle,
        kind: 'range-formatting',
        selector,
        triggerCharacters: [],
      })
    },
    $registerReferenceSupport: register('reference'),
    $registerRenameSupport: register('rename'),
    $registerSelectionRangeProvider: other,
    $registerSignatureHelpProvider: register('signature-help'),
    $registerTypeDefinitionSupport: register('type-definition'),
    $registerTypeHierarchyProvider: other,
    // Word patterns and bracket rules: the host keeps its own copy for word ranges.
    $setLanguageConfiguration() {},
    $unregister: (handle: number) => providers.unregister(handle),
  }
}

export const createHandlers = (context: HandlerContext): MainThreadHandlers => {
  const { documents, editor, errors, log, markers, providers, services, workspaceFolder } = context
  const commands = new Set<string>()
  const contextKeys = new Map<string, unknown>()
  const statusBar = new StatusBar(context.bridge)
  const locks = new Map<string, { readonly extensionId: string; readonly release: () => void }>()
  const lockQueues = new Map<string, Promise<void>>()
  let outputChannelId = 0

  const files = createFileHandlers(services, log)

  const reportError = (error: any, prefix = ''): void => {
    const message = `${prefix}${error?.message || error?.stack || JSON.stringify(error)}`
    errors.push(message)
    console.error(`[vscode-compat] ${message}`)
  }

  // Edits of open files go through Lvce Editor, the others are written to disk.
  const applyWorkspaceEdit = async (edits: readonly any[]): Promise<boolean> => {
    const textEdits = new Map<string, { range: any; text: string }[]>()
    for (const edit of edits) {
      if (edit.textEdit) {
        const uri = reviveUri(edit.resource)
        textEdits.set(uri, [...(textEdits.get(uri) ?? []), edit.textEdit])
        continue
      }
      const { newResource, oldResource, options = {} } = edit
      if (newResource && oldResource) {
        await files.$rename(oldResource, newResource)
      } else if (newResource) {
        const content = options.contents ? VSBuffer.wrap(options.contents.buffer ?? options.contents) : undefined
        await files.$writeFile(newResource, content ?? VSBuffer.fromString(''))
      } else if (oldResource) {
        await files.$delete(oldResource, { recursive: options.recursive })
      }
    }
    for (const [uri, fileEdits] of textEdits) {
      if (!(await editor.applyEdits(uri, fileEdits))) {
        return false
      }
    }
    return true
  }

  return {
    MainThreadBulkEdits: {
      $tryApplyWorkspaceEdit: (dto: any) => applyWorkspaceEdit((dto.value ?? dto).edits),
    },
    MainThreadClipboard: {
      $writeText: (text: string) => context.bridge('writeClipboard', text),
    },
    MainThreadCommands: {
      async $executeCommand(id: string, args: any): Promise<unknown> {
        // Arguments with binary data arrive wrapped (SerializableObjectWithBuffers).
        const actualArgs: readonly unknown[] = (Array.isArray(args) ? args : args?.value) ?? []
        if (id === 'setContext' || id === '_setContext') {
          contextKeys.set(String(actualArgs[0]), actualArgs[1])
          return undefined
        }
        if (!commands.has(id)) {
          await context.activateByEvent(`onCommand:${id}`)
        }
        if (!commands.has(id)) {
          if (id === 'vscode.open' || id === '_workbench.open') {
            return editor.show(actualArgs[0] as UriComponents, undefined)
          }
          return log.fail(`command "${id}"`)
        }
        return context.executeContributedCommand(id, actualArgs)
      },
      $fireCommandActivationEvent: (id: string) => void context.activateByEvent(`onCommand:${id}`),
      $getCommands: () => [...commands],
      $registerCommand: (id: string) => void commands.add(id),
      $unregisterCommand: (id: string) => void commands.delete(id),
    },
    MainThreadConfiguration: {
      // Kept until Lvce Editor is closed. Its settings file is not changed.
      $removeConfigurationOption: (_target: unknown, key: string) => context.updateSetting(key, undefined),
      $updateConfigurationOption: (_target: unknown, key: string, value: unknown) => context.updateSetting(key, value),
    },
    MainThreadConsole: {
      $logExtensionHostMessage({ arguments: args, severity }: { severity: string; arguments: string }) {
        console.info(`[vscode-ext-host:${severity}] ${String(args).slice(0, 2000)}`)
      },
    },
    MainThreadDiagnostics: {
      $changeMany(owner: string, entries: readonly [UriComponents, any[] | undefined][]) {
        markers.change(
          owner,
          entries.map(([uri, items]) => [reviveUri(uri), items]),
        )
      },
      $clear: (owner: string) => markers.clear(owner),
    },
    MainThreadDocumentContentProviders: {
      // Virtual documents can be opened by extensions, but not shown.
      $registerTextContentProvider() {},
      $unregisterTextContentProvider() {},
    },
    MainThreadDocuments: {
      async $trySaveDocument(components: UriComponents): Promise<boolean> {
        const uri = reviveUri(components)
        if (!documents.get(uri)?.hasEditor) {
          return false
        }
        await context.bridge('save')
        return true
      },
      async $tryOpenDocument(components: UriComponents): Promise<UriComponents> {
        const uri = reviveUri(components)
        if (!documents.get(uri)) {
          if (components.scheme !== 'file') {
            log.fail(`document "${components.scheme}"`)
          }
          const path = URI.revive(components).fsPath
          const { error, value } = await services('Services.readFile', path)
          if (error) {
            throw new Error(`cannot open ${uri}: ${error.message}`)
          }
          // The document is sent before this call returns: extensions use it right after.
          documents.openInBackground({
            languageId: context.getLanguageId(path),
            text: new TextDecoder().decode(value),
            uri,
          })
        }
        return components
      },
    },
    MainThreadErrors: {
      $onUnexpectedError: (error: any) => reportError(error),
    },
    MainThreadExtensionService: {
      async $acquireExtensionLock(callId: string, extensionId: string): Promise<void> {
        const previous = lockQueues.get(extensionId) ?? Promise.resolve()
        const { promise, resolve } = Promise.withResolvers<void>()
        locks.set(callId, { extensionId, release: resolve })
        lockQueues.set(
          extensionId,
          previous.then(() => promise),
        )
        await previous
      },
      $activateExtension: ({ value }: { value: string }) => log.fail(`activate extension "${value}"`),
      $asBrowserUri: (uri: UriComponents) => uri,
      $getExtension: () => undefined,
      $onDidActivateExtension: ({ value }: { value: string }) => context.onActivated(value),
      $onExtensionActivationError: ({ value }: { value: string }, error: any) =>
        reportError(error, `${value} failed to activate: `),
      $onExtensionRuntimeError: ({ value }: { value: string }, error: any) => reportError(error, `${value}: `),
      $onWillActivateExtension() {},
      $releaseExtensionLock(callId: string) {
        locks.get(callId)?.release()
        locks.delete(callId)
      },
      $setPerformanceMarks() {},
    },
    MainThreadFileSystem: {
      ...files,
      $ensureActivation: (scheme: string) => context.activateByEvent(`onFileSystem:${scheme}`),
    },
    MainThreadFileSystemEventService: {
      // Lvce Editor reports file changes for the whole workspace; see Session.handleFileChanges.
      $unwatch() {},
      $watch() {},
    },
    MainThreadLanguageFeatures: createLanguageFeatureHandlers(providers),
    MainThreadLanguageModelTools: {
      $getTools: () => [],
    },
    MainThreadLocalization: {
      $fetchBuiltInBundleUri: () => undefined,
      async $fetchBundleContents(uri: UriComponents): Promise<string> {
        const { error, value } = await services('Services.readFile', URI.revive(uri).fsPath)
        if (error) {
          throw new Error(error.message)
        }
        return new TextDecoder().decode(value)
      },
    },
    MainThreadLogger: {
      $createLogger() {},
      $deregisterLogger() {},
      $flush() {},
      $log(_file: UriComponents, messages: readonly [number, string][]) {
        for (const [level, message] of messages) {
          // LogLevel.Warning and above; everything else would flood the console.
          if (level >= 4) {
            console.info(`[vscode-ext-host:log] ${message.slice(0, 1000)}`)
          }
        }
      },
      $registerLogger() {},
      $setVisibility() {},
    },
    MainThreadMessageService: {
      $showMessage(severity: number, message: string): undefined {
        // Lvce Editor's notifications of extensions have no buttons: the extension
        // sees a message that the user dismissed.
        context.showMessage(severity === 3 ? 'error' : severity === 2 ? 'warning' : 'info', message)
      },
    },
    MainThreadOutputService: {
      $register: (label: string) => `${label}#${++outputChannelId}`,
    },
    MainThreadQuickOpen: createQuickInputHandlers(context.bridge, context.quickInputHost),
    MainThreadStatusBar: {
      $disposeEntry: (id: string) => statusBar.remove(id),
      $setEntry: (
        id: string,
        _statusId: string,
        _extensionId: string | undefined,
        name: string,
        text: string,
        tooltip: { readonly value: string } | string | undefined,
        _hasTooltipProvider: boolean,
        command: { readonly id: string } | undefined,
      ) => statusBar.set(id, { command: command?.id, name, text, tooltip }),
    },
    MainThreadStorage: {
      $initializeExtensionStorage: (shared: boolean, extensionId: string) =>
        services(
          'Services.getState',
          shared ? 'global' : `workspace-${encodeURIComponent(workspaceFolder)}`,
          extensionId,
        ),
      $setValue: (shared: boolean, extensionId: string, value: object) =>
        services(
          'Services.setState',
          shared ? 'global' : `workspace-${encodeURIComponent(workspaceFolder)}`,
          extensionId,
          JSON.stringify(value),
        ),
    },
    MainThreadTextEditors: {
      $tryApplyEdits(id: string, version: number, edits: readonly any[]): Promise<boolean> | boolean {
        const uri = getEditorUri(id)
        // As in VS Code: edits for an outdated text are refused.
        return documents.get(uri)?.version === version && editor.applyEdits(uri, edits)
      },
      $tryInsertSnippet(id: string, version: number, template: string, ranges: readonly any[]) {
        const uri = getEditorUri(id)
        return documents.get(uri)?.version === version && editor.insertSnippet(uri, template, ranges)
      },
      $trySetSelections: (id: string, selections: readonly any[]) => editor.setSelections(getEditorUri(id), selections),
      async $tryShowTextDocument(components: UriComponents, options: any): Promise<string | undefined> {
        const uri = await editor.show(components, options?.selection)
        return uri && getEditorId(uri)
      },
    },
    MainThreadWindow: {
      $getInitialState: () => ({ isActive: true, isFocused: true }),
    },
    MainThreadWorkspace: {
      async $checkExists(folders: readonly UriComponents[], includes: readonly string[]): Promise<boolean> {
        for (const folder of folders) {
          for (const include of includes) {
            const files = await services('Services.findFiles', {
              folder: URI.revive(folder).fsPath,
              include,
              maxResults: 1,
            })
            if (files.length > 0) {
              return true
            }
          }
        }
        return false
      },
      $isResourceTrusted: () => true,
      $loadCertificates: () => [],
      $registerEditSessionIdentityProvider() {},
      $requestResourceTrust: () => true,
      $requestWorkspaceTrust: () => true,
      $resolveDecoding: () => ({ candidateGuessEncodings: [], guessEncoding: false, preferredEncoding: 'utf8' }),
      $resolveEncoding: () => ({ addBOM: false, encoding: 'utf8' }),
      $resolveProxy: () => undefined,
      async $startFileSearch(folder: UriComponents | null, options: any): Promise<UriComponents[]> {
        const folderPath = folder ? URI.revive(folder).fsPath : workspaceFolder
        if (!folderPath) {
          return []
        }
        const getPattern = (value: any): string => (typeof value === 'string' ? value : value?.pattern)
        const excludes = [options.excludePattern ?? []].flat().flatMap((exclude: any) => {
          const pattern = exclude?.pattern ?? exclude
          return typeof pattern === 'object' ? Object.keys(pattern) : [getPattern(pattern)]
        })
        const include = getPattern(options.includePattern) ?? options.filePattern ?? '**/*'
        const files: readonly string[] = await services('Services.findFiles', {
          excludes: excludes.filter(Boolean),
          folder: folderPath,
          include: typeof include === 'object' ? Object.keys(include)[0] : include,
          maxResults: options.maxResults,
        })
        return files.map((file) => URI.file(file))
      },
      $validateDetectedEncoding: (_uri: UriComponents, encoding: string) => encoding,
    },
  }
}
