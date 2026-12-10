// Builds the Lvce Editor bridge extension into dist/extension:
//   extension.json, package.json
//   dist/bridgeMain.js                 (Lvce extension host worker side)
//   node/vscodeExtensionHostMain.js    (Node process with the vscode API)
//   vscode-extensions/<id>/            (VS Code extensions from Open VSX)
import { build } from 'esbuild'
import { cp, mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { paths, root } from './Config.ts'
import { downloadVscodeExtensions } from './downloadVscodeExtensions.ts'

export const buildExtension = async (): Promise<void> => {
  const out = paths.extensionDist
  await rm(out, { force: true, recursive: true })
  await mkdir(out, { recursive: true })
  await build({
    bundle: true,
    entryPoints: [join(root, 'src/bridge/bridgeMain.ts')],
    // The rpc packages contain lazily imported Node/Electron transports that
    // are never loaded in the extension host worker.
    external: ['node:*', 'electron', 'ws'],
    format: 'esm',
    logLevel: 'warning',
    outfile: join(out, 'dist/bridgeMain.js'),
    platform: 'browser',
    target: 'es2024',
  })
  await build({
    // Some bundled dependencies use require(); provide it in the ESM output.
    banner: {
      js: "import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);",
    },
    bundle: true,
    entryPoints: [join(root, 'src/node/vscodeExtensionHostMain.ts')],
    external: ['electron'],
    format: 'esm',
    logLevel: 'warning',
    outfile: join(out, 'node/vscodeExtensionHostMain.js'),
    platform: 'node',
    target: 'node22',
  })
  await cp(join(root, 'extension/extension.json'), join(out, 'extension.json'))
  await writeFile(
    join(out, 'package.json'),
    `${JSON.stringify({ name: 'vscode-extension-host', private: true, type: 'module' }, null, 2)}\n`,
  )
  await downloadVscodeExtensions()
  await cp(paths.vscodeExtensions, join(out, 'vscode-extensions'), { recursive: true })
  console.info(`[build] ${out}`)
}

if (import.meta.main) {
  await buildExtension()
}
