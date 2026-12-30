// Lets the tests import the protocol bundle that belongs to the built host
// (`node packages/vscode-ext-host/scripts/buildVscodeHost.ts`), as the build does.
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { paths } from '../../scripts/Config.ts'

const protocol = join(paths.vscodeExtHost, 'protocol.js')
if (!existsSync(protocol)) {
  throw new Error(`${protocol} is missing, run \`npm run build:vscode-host\` first`)
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.endsWith('/vscode-ext-host/protocol/index.js')) {
      return { format: 'module', shortCircuit: true, url: pathToFileURL(protocol).href }
    }
    return nextResolve(specifier, context)
  },
})
