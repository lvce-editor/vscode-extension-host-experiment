// Lvce Editor extension entry (runs in Lvce's extension host worker). It
// registers Lvce language feature providers and forwards every request to the
// Node-based VS Code extension host process.
import {
  activate as activateExtensionApi,
  closeUri,
  createNodeRpc,
  getWorkspaceFolder,
  openUri,
  registerCommand,
  registerCompletionProvider,
  registerDiagnosticProvider,
  registerHoverProvider,
  showQuickPick,
} from '@lvce-editor/api'
import { completionLanguages, diagnosticLanguages, hoverLanguages } from './Languages.ts'

interface Rpc {
  invoke(method: string, ...params: readonly unknown[]): Promise<any>
}

interface TextDocument {
  readonly languageId: string
  readonly text: string
  readonly uri: string
}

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
  void handleWindowEvents(rpc)
  return rpc
}

interface WindowEvent {
  readonly type: 'open' | 'close'
  readonly uri: string
}

// The Node process cannot call the bridge, so the bridge waits for its window
// events: webview panels to open (reveal) or close.
const handleWindowEvents = async (rpc: Rpc): Promise<void> => {
  for (;;) {
    let events: readonly WindowEvent[]
    try {
      events = await rpc.invoke('VscodeExtensionHost.waitForWindowEvents')
    } catch (error) {
      console.error(`[vscode-extension-host] window events failed: ${error}`)
      return
    }
    for (const event of events) {
      try {
        if (event.type === 'open') {
          await openUri(event.uri)
        } else if (event.type === 'close') {
          await closeUri(event.uri)
        }
      } catch (error) {
        console.error(`[vscode-extension-host] ${event.type} ${event.uri} failed: ${error}`)
      }
    }
  }
}

interface ContributedCommand {
  readonly id: string
  readonly title: string
  readonly extensionId: string
}

// Lvce Editor does not show the commands of VS Code extensions. This command
// lists them in a quick pick and runs the selected one in the Node process.
export const runVscodeCommand = async (): Promise<void> => {
  const commands: readonly ContributedCommand[] = await invoke('VscodeExtensionHost.getCommands')
  const selected = await showQuickPick({
    items: commands.map((command) => ({ description: command.extensionId, label: command.title, value: command.id })),
    placeholder: 'Run a command of a VS Code extension',
  })
  if (typeof selected === 'string') {
    await invoke('VscodeExtensionHost.runCommand', selected)
  }
}

interface ContributedView {
  readonly id: string
  readonly name: string
  readonly extensionId: string
}

// Lvce Editor has no activity bar entries for VS Code extensions. This command
// lists their webview views (for example Claude Code and Codex) and opens the
// selected one as an editor tab.
export const openVscodeView = async (): Promise<void> => {
  const views: readonly ContributedView[] = await invoke('VscodeExtensionHost.getViews')
  const selected = await showQuickPick({
    items: views.map((view) => ({ description: view.extensionId, label: view.name, value: view.id })),
    placeholder: 'Open a view of a VS Code extension',
  })
  if (typeof selected === 'string') {
    await invoke('VscodeExtensionHost.showView', selected)
  }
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
  registerCommand({ execute: runVscodeCommand, id: 'vscodeExtensionHost.runCommand' })
  registerCommand({ execute: openVscodeView, id: 'vscodeExtensionHost.openView' })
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
