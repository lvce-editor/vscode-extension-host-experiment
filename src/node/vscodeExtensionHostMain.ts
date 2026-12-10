// Entry point of the Node process that Lvce Editor starts for the bridge
// extension (extension.json rpc type "node-process").
import { NodeRpcProcess } from '@lvce-editor/rpc'
import { fileURLToPath } from 'node:url'
import { commandMap, initialize, type InitializeOptions } from '../host/CommandMap.ts'

// The build places VS Code extensions next to this bundle:
// <extension>/node/vscodeExtensionHostMain.js and <extension>/vscode-extensions/.
const defaultExtensionsPath = fileURLToPath(new URL('../vscode-extensions/', import.meta.url))

await NodeRpcProcess.create({
  commandMap: {
    ...commandMap,
    'VscodeExtensionHost.initialize': (options: Partial<InitializeOptions> = {}) =>
      initialize({ ...options, extensionsPath: options.extensionsPath || defaultExtensionsPath }),
  },
})
