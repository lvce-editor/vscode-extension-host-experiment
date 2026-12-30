import { NodeRpcProcess } from '@lvce-editor/rpc'
import { fileURLToPath } from 'node:url'
import { createServices } from './Services.ts'

// The build places the VS Code extensions next to this directory.
const extensionsPath = fileURLToPath(new URL('../vscode-extensions', import.meta.url))

await NodeRpcProcess.create({ commandMap: createServices(extensionsPath) })
