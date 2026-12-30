// Entry of the utility process that runs VS Code's extension host. LVCE starts it
// as a "node-process" rpc and hands over one MessagePort. The launcher only speaks
// LVCE's start protocol, then gives the port to the unmodified host in the way VS
// Code's main process would: as the first message of process.parentPort.
import { ElectronMessagePortRpcClient, ElectronUtilityProcessRpcClient } from '@lvce-editor/rpc'

interface HostPort {
  close(): void
  on(event: 'close', listener: () => void): void
}

type PortListener = (event: { readonly data: undefined; readonly ports: readonly HostPort[] }) => void

// VS Code's host prevents extensions from calling process.exit.
const exit = process.exit.bind(process)

// The host needs up to 5 s to deactivate extensions (extensionHostTerminationBudgetMs).
const terminationTimeout = 6000

const { promise: portPromise, resolve: resolvePort } = Promise.withResolvers<HostPort>()

// Replaced by the build with the version of the pinned commit.
declare const VSCODE_VERSION: string

const startHost = async (port: HostPort): Promise<void> => {
  port.on('close', () => {
    setTimeout(() => exit(0), terminationTimeout)
  })
  Object.assign(globalThis, {
    _VSCODE_FILE_ROOT: import.meta.dirname,
    _VSCODE_PACKAGE_JSON: { version: VSCODE_VERSION },
    _VSCODE_PRODUCT_JSON: {
      applicationName: 'lvce-vscode-host',
      dataFolderName: '.lvce-vscode-host',
      nameLong: 'Lvce Editor',
      nameShort: 'Lvce Editor',
      urlProtocol: 'lvce',
      version: VSCODE_VERSION,
    },
  })
  // MessagePortExtHostConnection in VS Code's extensionHostEnv.ts.
  process.env.VSCODE_WILL_SEND_MESSAGE_PORT = '1'
  process.env.VSCODE_HANDLES_UNCAUGHT_ERRORS = 'true'
  process.argv.push('--skipWorkspaceStorageLock')
  // The host waits for its port with process.parentPort.on('message'). LVCE has already
  // delivered the port, so its listener gets it from here instead of from Electron.
  const { parentPort } = process as any
  parentPort.on = (event: string, listener: PortListener) => {
    if (event === 'message') {
      queueMicrotask(() => listener({ data: undefined, ports: [port] }))
    }
    return parentPort
  }
  console.info(`[vscode-ext-host] pid=${process.pid} type=${(process as any).type}`)
  // Resolved at runtime: the bundle is built separately and must stay unmodified.
  const hostUrl = new URL('extensionHostProcess.js', import.meta.url).href
  await import(hostUrl)
}

void portPromise.then(startHost).catch((error) => {
  console.error(`[vscode-ext-host] failed to start: ${error?.stack || error}`)
  exit(1)
})

// LVCE first sends a control port and then, over that port, the port of the
// connection. NodeRpcProcess of @lvce-editor/rpc does the same, but would start its
// own JSON-RPC on the second port, which belongs to VS Code's protocol here.
const commandMap = {
  async 'HandleElectronMessagePort.handleElectronMessagePort'(messagePort: any): Promise<void> {
    await ElectronMessagePortRpcClient.create({ commandMap, messagePort })
  },
  'NodeRpcProcess.handleElectronMessagePort'(messagePort: HostPort): void {
    resolvePort(messagePort)
  },
}

await ElectronUtilityProcessRpcClient.create({ commandMap })
