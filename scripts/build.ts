// Builds the Lvce Editor bridge extension into dist/extension:
//   extension.json, package.json
//   dist/bridgeMain.js                 (Lvce extension host worker side)
//   node/vscodeExtensionHostMain.js    (Node process with the vscode API)
//   dist/webviewWorkerMain.js          (worker of the Lvce webview for VS Code webview panels)
//   dist/webviewHost.js, media/        (outer frame of VS Code webview panels)
//   vscode-extensions/<id>/            (VS Code extensions from Open VSX and test/fixtures)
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
  // The worker of the bridge's Lvce webview and the outer webview frame.
  await build({
    bundle: true,
    entryPoints: [join(root, 'src/bridge/webviewWorkerMain.ts')],
    external: ['node:*', 'electron', 'ws'],
    format: 'esm',
    logLevel: 'warning',
    outfile: join(out, 'dist/webviewWorkerMain.js'),
    platform: 'browser',
    target: 'es2024',
  })
  await build({
    bundle: true,
    entryPoints: [join(root, 'src/webview/webviewHost.ts')],
    format: 'esm',
    logLevel: 'warning',
    outfile: join(out, 'dist/webviewHost.js'),
    platform: 'browser',
    target: 'es2024',
  })
  await cp(join(root, 'extension/media'), join(out, 'media'), { recursive: true })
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
  // Local test extensions, such as the webview sample.
  await cp(join(root, 'test/fixtures/vscode-extensions'), join(out, 'vscode-extensions'), { recursive: true })
  console.info(`[build] ${out}`)
}

if (import.meta.main) {
  await buildExtension()
}
