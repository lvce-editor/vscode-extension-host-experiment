// Worker of the bridge's Lvce webview (extension.json `webViews`). Lvce Editor
// starts it for each opened `.vscode-webview` file and connects it to the outer
// webview frame. The worker reads the file, which the Node process wrote for a
// VS Code webview panel, and sends the panel's url to the frame.
import { MessagePortRpcParent, WebWorkerRpcClient } from '@lvce-editor/rpc'

interface Rpc {
  invoke(method: string, ...params: readonly unknown[]): Promise<any>
}

interface CreateOptions {
  readonly id: number
  readonly uri: string
}

const ports = new Map<number, Rpc>()

const setPort = async (id: number, port: MessagePort): Promise<void> => {
  const rpc = (await MessagePortRpcParent.create({ commandMap: {}, messagePort: port })) as unknown as Rpc
  ports.set(id, rpc)
}

const create = async ({ id, uri }: CreateOptions): Promise<void> => {
  const port = ports.get(id)
  if (!port) {
    throw new Error(`No webview port ${id}`)
  }
  const content = await rpc.invoke('WebView.readFile', uri)
  const info = JSON.parse(content)
  await port.invoke('initialize', { title: info.title, url: info.url })
}

const rpc = (await WebWorkerRpcClient.create({
  commandMap: {
    '_WebView.create': create,
    '_WebView.setPort': setPort,
    // Panels are not restored after a restart.
    'WebView.saveState': () => ({}),
  },
})) as unknown as Rpc
