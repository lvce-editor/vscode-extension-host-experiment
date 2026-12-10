// Lvce Editor extension entry (runs in Lvce's extension host worker). It
// registers Lvce language feature providers and forwards every request to the
// Node-based VS Code extension host process.
import {
  activate as activateExtensionApi,
  createNodeRpc,
  getWorkspaceFolder,
  registerCompletionProvider,
  registerDiagnosticProvider,
  registerHoverProvider,
} from '@lvce-editor/api'

interface Rpc {
  invoke(method: string, ...params: readonly unknown[]): Promise<any>
}

interface TextDocument {
  readonly languageId: string
  readonly text: string
  readonly uri: string
}

// Keep in sync with extension/extension.json.
export const completionLanguages = ['html', 'css', 'typescript', 'javascript']
export const diagnosticLanguages = ['css', 'typescript', 'javascript']
export const hoverLanguages = ['html', 'css', 'typescript', 'javascript']

let rpcPromise: Promise<Rpc> | undefined

const createRpc = async (): Promise<Rpc> => {
  const rpc = (await createNodeRpc({ id: 'vscode-extension-host' })) as unknown as Rpc
  let workspaceFolder = ''
  try {
    workspaceFolder = (await getWorkspaceFolder()) || ''
  } catch {
    // no workspace folder
  }
  await rpc.invoke('VscodeExtensionHost.initialize', { workspaceFolder })
  return rpc
}

const invoke = async (method: string, ...params: readonly unknown[]): Promise<any> => {
  if (!rpcPromise) {
    rpcPromise = createRpc()
    rpcPromise.catch(() => {
      rpcPromise = undefined
    })
  }
  const rpc = await rpcPromise
  return rpc.invoke(method, ...params)
}

let isActivated = false

export const activate = async (): Promise<void> => {
  if (isActivated) {
    return
  }
  isActivated = true
  await activateExtensionApi()
  for (const languageId of completionLanguages) {
    registerCompletionProvider({
      id: `vscode-extension-host.provideCompletions.${languageId}`,
      languageId,
      provideCompletions: (textDocument: TextDocument, offset: number) =>
        invoke('VscodeExtensionHost.provideCompletions', textDocument.uri, languageId, textDocument.text, offset),
    })
  }
  for (const languageId of diagnosticLanguages) {
    registerDiagnosticProvider({
      id: `vscode-extension-host.provideDiagnostics.${languageId}`,
      languageId,
      provideDiagnostics: (textDocument: TextDocument) =>
        invoke('VscodeExtensionHost.provideDiagnostics', textDocument.uri, languageId, textDocument.text),
    })
  }
  for (const languageId of hoverLanguages) {
    registerHoverProvider({
      id: `vscode-extension-host.provideHover.${languageId}`,
      languageId,
      provideHover: (textDocument: TextDocument, offset: number) =>
        invoke('VscodeExtensionHost.provideHover', textDocument.uri, languageId, textDocument.text, offset),
    })
  }
}

await activate()
