// Entry of the web worker. The bridge starts it, gives it a port to the host process
// and one to the node services, and then forwards Lvce Editor's requests.
import { MessagePortRpcParent, WebWorkerRpcClient } from '@lvce-editor/rpc'
import type { LvceTextDocument } from './Documents.ts'
import type { ActiveEditor } from './Editor.ts'
import type { Invoke } from './Handlers.ts'
import { Session } from './Session.ts'

interface Rpc {
  invoke: Invoke
}

declare const VSCODE_VERSION: string

let ports: { readonly host: MessagePort; readonly services: Rpc } | undefined
let session: Promise<Session> | undefined

const getSession = async (): Promise<Session> => {
  if (!session) {
    throw new Error('The VS Code extension host is not started')
  }
  return session
}

const commandMap = {
  'VscodeCompat.connect': async (hostPort: MessagePort, servicesPort: MessagePort): Promise<void> => {
    const services = (await MessagePortRpcParent.create({
      commandMap: {},
      isMessagePortOpen: true,
      messagePort: servicesPort,
    })) as unknown as Rpc
    servicesPort.start()
    ports = { host: hostPort, services }
  },
  'VscodeCompat.executeCommand': async (id: string, active: ActiveEditor | undefined) =>
    (await getSession()).executeCommand(id, active),
  'VscodeCompat.handleFileChanges': async (changes: object) => (await getSession()).handleFileChanges(changes),
  'VscodeCompat.prepareRename': async (document: LvceTextDocument, offset: number) =>
    (await getSession()).prepareRename(document, offset),
  'VscodeCompat.provideCodeActions': async (document: LvceTextDocument, offset: number) =>
    (await getSession()).provideCodeActions(document, offset),
  'VscodeCompat.provideCompletions': async (document: LvceTextDocument, offset: number) =>
    (await getSession()).provideCompletions(document, offset),
  'VscodeCompat.provideDefinition': async (document: LvceTextDocument, offset: number) =>
    (await getSession()).provideDefinition(document, offset),
  'VscodeCompat.provideDiagnostics': async (document: LvceTextDocument) =>
    (await getSession()).provideDiagnostics(document),
  'VscodeCompat.provideDocumentSymbols': async (document: LvceTextDocument) =>
    (await getSession()).provideDocumentSymbols(document),
  'VscodeCompat.provideFormattingEdits': async (document: LvceTextDocument) =>
    (await getSession()).provideFormattingEdits(document),
  'VscodeCompat.provideHover': async (document: LvceTextDocument, offset: number) =>
    (await getSession()).provideHover(document, offset),
  'VscodeCompat.provideImplementations': async (document: LvceTextDocument, offset: number) =>
    (await getSession()).provideImplementations(document, offset),
  'VscodeCompat.provideReferences': async (document: LvceTextDocument, offset: number) =>
    (await getSession()).provideReferences(document, offset),
  'VscodeCompat.provideRename': async (document: LvceTextDocument, offset: number, newName: string) =>
    (await getSession()).provideRename(document, offset, newName),
  'VscodeCompat.provideSignatureHelp': async (document: LvceTextDocument, offset: number) =>
    (await getSession()).provideSignatureHelp(document, offset),
  'VscodeCompat.provideTypeDefinition': async (document: LvceTextDocument, offset: number) =>
    (await getSession()).provideTypeDefinition(document, offset),
  'VscodeCompat.retainDocuments': async (uris: readonly string[]) => (await getSession()).retainDocuments(uris),
  'VscodeCompat.start': async (options: { readonly settings: Record<string, unknown>; workspaceFolder: string }) => {
    if (!ports) {
      throw new Error('The ports of the VS Code extension host are not connected')
    }
    const { host, services } = ports
    session = Session.create({
      ...options,
      bridge: (method, ...args) => bridge.invoke(`VscodeCompatBridge.${method}`, ...args),
      hostPort: host as any,
      notifyDiagnosticsChanged: (uri) => void bridge.invoke('VscodeCompatBridge.refreshDiagnostics', uri),
      services: (method, ...args) => services.invoke(method, ...args),
      showMessage: (type, message) => void bridge.invoke('VscodeCompatBridge.showMessage', type, message),
      vscodeVersion: VSCODE_VERSION,
    })
    await session
  },
  'VscodeCompat.startup': async () => (await getSession()).startup(),
}

const bridge = (await WebWorkerRpcClient.create({ commandMap })) as unknown as Rpc
