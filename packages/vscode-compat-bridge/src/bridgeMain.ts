// Lvce Editor extension entry (runs in an isolated extension worker). It starts the
// compat worker, connects it to the two node processes with message ports, and
// forwards Lvce Editor's language feature requests. It holds no document state.
import {
  activate as activateExtensionApi,
  createRpc,
  executeCommand,
  getPreference,
  getWorkspaceFolder,
  registerCompletionProvider,
  registerDiagnosticProvider,
  registerFileChangeHandler,
  registerFormattingProvider,
  registerHoverProvider,
  showNotification,
} from '@lvce-editor/api'
import { ExtensionManagementWorker } from '@lvce-editor/rpc-registry'
import { completionLanguages, diagnosticLanguages, hoverLanguages } from './Languages.ts'
import { providerPrefix } from './Manifest.ts'

interface Rpc {
  invoke(method: string, ...params: readonly unknown[]): Promise<any>
  invokeAndTransfer(method: string, ...params: readonly unknown[]): Promise<any>
}

interface TextDocument {
  readonly languageId: string
  readonly text: string
  readonly uri: string
}

// Starts a node process of extension.json and returns the other end of its port.
// createNodeRpc of the extension API would keep the port in this worker, but the
// compat worker has to own it.
const connectNodeProcess = async (id: string): Promise<MessagePort> => {
  const { port1, port2 } = new MessageChannel()
  await ExtensionManagementWorker.invokeAndTransfer('Extensions.createNodeRpcMessagePort', id, port1)
  return port2
}

const toPath = (uriOrPath: string): string => {
  return uriOrPath.startsWith('file://') ? decodeURIComponent(new URL(uriOrPath).pathname) : uriOrPath
}

let refreshTimer: ReturnType<typeof setTimeout> | undefined

const commandMap = {
  // Lvce Editor only asks for diagnostics after changes, but extensions publish them at any time.
  'VscodeCompatBridge.refreshDiagnostics'(): void {
    refreshTimer ??= setTimeout(() => {
      refreshTimer = undefined
      executeCommand('Editor.updateDiagnosticsAll').catch((error) => {
        console.error(`[vscode-compat] failed to refresh diagnostics: ${error}`)
      })
    }, 50)
  },
  'VscodeCompatBridge.showMessage'(type: 'error' | 'info' | 'warning', message: string): void {
    console.info(`[vscode-compat] message (${type}): ${message}`)
    showNotification(type, message).catch((error) => {
      console.error(`[vscode-compat] failed to show a message: ${error}`)
    })
  },
}

// Lvce Editor does not tell extensions that an editor was closed, so this asks for the
// open ones. Files of requests that arrive in the meantime count as open: they can be
// newer than the answer.
const openEditorsInterval = 1000
const requestedUris = new Set<string>()

const watchOpenEditors = async (worker: Rpc): Promise<void> => {
  for (;;) {
    await new Promise((resolve) => setTimeout(resolve, openEditorsInterval))
    requestedUris.clear()
    try {
      const uris = await executeCommand('GetActiveEditor.getOpenEditorUris')
      if (Array.isArray(uris)) {
        await worker.invoke('VscodeCompat.retainDocuments', [...uris, ...requestedUris])
      }
    } catch (error) {
      console.error(`[vscode-compat] failed to update the open editors: ${error}`)
    }
  }
}

const start = async (): Promise<Rpc> => {
  const worker = (await createRpc({ commandMap, id: 'vscode-compat.worker' })) as unknown as Rpc
  const [hostPort, servicesPort, workspaceFolder, settings] = await Promise.all([
    connectNodeProcess('vscode-compat.host'),
    connectNodeProcess('vscode-compat.services'),
    getWorkspaceFolder().catch(() => ''),
    // Settings of VS Code extensions, for example {"eslint.run": "onType"}.
    getPreference('vscodeCompat.settings').catch(() => undefined),
  ])
  await worker.invokeAndTransfer('VscodeCompat.connect', hostPort, servicesPort)
  await worker.invoke('VscodeCompat.start', {
    settings: settings ?? {},
    workspaceFolder: toPath(workspaceFolder || ''),
  })
  void watchOpenEditors(worker)
  return worker
}

let workerPromise: Promise<Rpc> | undefined

const invoke = async (method: string, ...params: readonly unknown[]): Promise<any> => {
  if (!workerPromise) {
    workerPromise = start()
    workerPromise.catch((error) => {
      console.error(`[vscode-compat] failed to start: ${error?.stack || error}`)
      workerPromise = undefined
    })
  }
  const worker = await workerPromise
  return worker.invoke(method, ...params)
}

const request = (method: string, document: TextDocument, ...params: readonly unknown[]): Promise<any> => {
  requestedUris.add(document.uri)
  return invoke(method, document, ...params)
}

const getId = (method: string, languageId: string): string => `${providerPrefix}.${method}.${languageId}`

let isActivated = false

export const activate = async (): Promise<void> => {
  if (isActivated) {
    return
  }
  isActivated = true
  await activateExtensionApi()
  for (const languageId of completionLanguages) {
    registerCompletionProvider({
      id: getId('provideCompletions', languageId),
      languageId,
      provideCompletions: ({ text, uri }: TextDocument, offset: number) =>
        request('VscodeCompat.provideCompletions', { languageId, text, uri }, offset),
    })
    registerFormattingProvider({
      format: ({ text, uri }: TextDocument) =>
        request('VscodeCompat.provideFormattingEdits', { languageId, text, uri }),
      id: getId('provideFormattingEdits', languageId),
      languageId,
    } as any)
  }
  for (const languageId of diagnosticLanguages) {
    registerDiagnosticProvider({
      id: getId('provideDiagnostics', languageId),
      languageId,
      provideDiagnostics: ({ text, uri }: TextDocument) =>
        request('VscodeCompat.provideDiagnostics', { languageId, text, uri }),
    })
  }
  for (const languageId of hoverLanguages) {
    registerHoverProvider({
      id: getId('provideHover', languageId),
      languageId,
      provideHover: ({ text, uri }: TextDocument, offset: number) =>
        request('VscodeCompat.provideHover', { languageId, text, uri }, offset),
    })
  }
  registerFileChangeHandler((changes) => {
    // Nothing to report before the first request has started the host.
    return workerPromise && invoke('VscodeCompat.handleFileChanges', changes)
  })
}

await activate()
