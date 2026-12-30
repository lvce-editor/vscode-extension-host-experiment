// Builds the Lvce Editor extension for VS Code's own extension host into
// dist/compat-extension:
//   extension.json, package.json
//   dist/bridgeMain.js          (Lvce extension host worker side)
//   dist/compatWorkerMain.js    (web worker with the MainThread* side)
//   node/launcherMain.js        (utility process: starts the unmodified host)
//   node/extensionHostProcess.js, LICENSE.txt, ThirdPartyNotices.txt
//   node/servicesMain.js        (utility process: file system and manifests)
//   node/node_modules/@vscode/spdlog  (log files for the host, without the native module)
//   vscode-extensions/<id>/     (VS Code extensions from Open VSX and test/fixtures)
import { build, type Plugin } from 'esbuild'
import { cp, mkdir, readdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createManifest } from '../packages/vscode-compat-bridge/src/Manifest.ts'
import { buildVscodeHost } from '../packages/vscode-ext-host/scripts/buildVscodeHost.ts'
import { compatExtensionId, paths, root, vscode, vscodeHostExtensions } from './Config.ts'
import { downloadVscodeExtensions } from './downloadVscodeExtensions.ts'

const common = {
  bundle: true,
  define: { VSCODE_VERSION: JSON.stringify(vscode.version) },
  format: 'esm',
  logLevel: 'warning',
} as const

// The source of the protocol needs VS Code's sources. Use the bundle that was built
// together with the host.
const usePrebuiltProtocol: Plugin = {
  name: 'use-prebuilt-protocol',
  setup({ onResolve }) {
    onResolve({ filter: /vscode-ext-host\/protocol\/index\.js$/ }, () => ({
      path: join(paths.vscodeExtHost, 'protocol.js'),
    }))
  },
}

const buildBrowser = async (entryPoint: string, outfile: string): Promise<void> => {
  await build({
    ...common,
    entryPoints: [join(root, entryPoint)],
    // Lazily imported Node and Electron transports of the rpc packages.
    external: ['node:*', 'electron', 'ws'],
    outfile,
    platform: 'browser',
    plugins: [usePrebuiltProtocol],
    target: 'es2024',
  })
}

const buildNode = async (entryPoint: string, outfile: string): Promise<void> => {
  await build({
    ...common,
    banner: {
      js: "import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);",
    },
    entryPoints: [join(root, entryPoint)],
    external: ['electron'],
    outfile,
    platform: 'node',
    target: 'node22',
  })
}

// Everything except the VS Code extensions.
export const buildCode = async (): Promise<void> => {
  const out = paths.compatExtensionDist
  await buildVscodeHost()
  await mkdir(join(out, 'node'), { recursive: true })
  await buildBrowser('packages/vscode-compat-bridge/src/bridgeMain.ts', join(out, 'dist/bridgeMain.js'))
  await buildBrowser('packages/vscode-compat-worker/src/compatWorkerMain.ts', join(out, 'dist/compatWorkerMain.js'))
  await buildNode('packages/vscode-ext-host/src/launcherMain.ts', join(out, 'node/launcherMain.js'))
  await buildNode('packages/vscode-ext-host/src/servicesMain.ts', join(out, 'node/servicesMain.js'))
  const spdlog = join(out, 'node/node_modules/@vscode/spdlog')
  await buildNode('packages/vscode-ext-host/src/spdlog.ts', join(spdlog, 'index.js'))
  await writeFile(join(spdlog, 'package.json'), '{ "name": "@vscode/spdlog", "type": "module", "main": "index.js" }\n')
  for (const file of await readdir(paths.vscodeExtHost)) {
    if (file !== 'protocol.js') {
      await cp(join(paths.vscodeExtHost, file), join(out, 'node', file))
    }
  }
  await writeFile(join(out, 'extension.json'), `${JSON.stringify(createManifest(compatExtensionId), null, 2)}\n`)
  await writeFile(
    join(out, 'package.json'),
    `${JSON.stringify({ name: 'vscode-compat', private: true, type: 'module' }, null, 2)}\n`,
  )
}

export const buildVscodeHostExtension = async (): Promise<void> => {
  const out = paths.compatExtensionDist
  await rm(out, { force: true, recursive: true })
  await buildCode()
  const extensions = join(out, 'vscode-extensions')
  await downloadVscodeExtensions(vscodeHostExtensions, extensions)
  // Local test extensions of this host.
  await cp(join(root, 'test/fixtures/vscode-host-extensions'), extensions, { recursive: true })
  console.info(`[build:vscode-host] ${out}`)
}

if (import.meta.main) {
  await buildVscodeHostExtension()
}
