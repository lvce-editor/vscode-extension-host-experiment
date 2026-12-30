// Bundles VS Code's extension host and its protocol definitions from the pinned
// commit, without source changes, into .tmp/vscode-ext-host:
//   extensionHostProcess.js   the unmodified host (utility process)
//   protocol.js               rpc protocol for the other side (compat worker)
//   LICENSE.txt               VS Code's MIT license
//   ThirdPartyNotices.txt     licenses of the bundled npm packages
//   build.json                what the bundle was built from
import { build, type Metafile } from 'esbuild'
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { copyFile, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { paths, root, vscode } from '../../../scripts/Config.ts'
import { fetchVscodeSource } from './fetchVscodeSource.ts'

const packageRoot = join(root, 'packages/vscode-ext-host')

// Native or optional modules. The host loads them lazily and works without them.
const external = [
  '@vscode/native-watchdog',
  '@vscode/ripgrep-universal',
  '@vscode/spdlog',
  '@vscode/windows-ca-certs',
  '@vscode/windows-process-tree',
  'electron',
  'kerberos',
]

const hashedInputs = [
  'package-lock.json',
  'packages/vscode-ext-host/protocol/index.js',
  'packages/vscode-ext-host/scripts/buildVscodeHost.ts',
  'packages/vscode-ext-host/scripts/fetchVscodeSource.ts',
]

const getBuildInfo = async () => {
  const hash = createHash('sha256')
  for (const input of hashedInputs) {
    hash.update(await readFile(join(root, input)))
  }
  return { commit: vscode.commit, inputs: hash.digest('hex'), version: vscode.version }
}

const isCurrent = async (info: object): Promise<boolean> => {
  const path = join(paths.vscodeExtHost, 'build.json')
  return existsSync(path) && (await readFile(path, 'utf8')) === JSON.stringify(info)
}

const getNotices = async (metafiles: readonly Metafile[]): Promise<string> => {
  const packages = new Set<string>()
  for (const metafile of metafiles) {
    for (const input of Object.keys(metafile.inputs)) {
      const match = /^.*node_modules\/((?:@[^/]+\/)?[^/]+)\//.exec(input)
      if (match) {
        packages.add(match[0])
      }
    }
  }
  const notices: string[] = []
  for (const path of [...packages].sort()) {
    const directory = join(root, path)
    const { license, name, version } = JSON.parse(await readFile(join(directory, 'package.json'), 'utf8'))
    const licenseFile = (await readdir(directory)).find((file) => /^licen[cs]e/i.test(file))
    const text = licenseFile ? await readFile(join(directory, licenseFile), 'utf8') : ''
    notices.push(`${name} ${version} (${license})\n\n${text.trim()}\n`)
  }
  return notices.join(`\n${'-'.repeat(80)}\n\n`)
}

export const buildVscodeHost = async (): Promise<void> => {
  const out = paths.vscodeExtHost
  const info = await getBuildInfo()
  if (await isCurrent(info)) {
    console.info(`[vscode-ext-host] up to date: ${vscode.commit}`)
    return
  }
  await fetchVscodeSource()
  await rm(out, { force: true, recursive: true })
  await mkdir(out, { recursive: true })
  const source = join(paths.vscodeSource, 'src')
  const common = {
    absWorkingDir: root,
    bundle: true,
    format: 'esm',
    legalComments: 'inline',
    logLevel: 'warning',
    metafile: true,
    target: 'es2024',
    tsconfig: join(source, 'tsconfig.json'),
  } as const
  const host = await build({
    ...common,
    // Bundled CommonJS dependencies use require() for Node's modules.
    banner: {
      js: "import { createRequire as __createRequire } from 'node:module'; var require = __createRequire(import.meta.url);",
    },
    entryPoints: [join(source, 'vs/workbench/api/node/extensionHostProcess.ts')],
    external,
    outfile: join(out, 'extensionHostProcess.js'),
    platform: 'node',
  })
  const protocol = await build({
    ...common,
    alias: { '@vs': join(source, 'vs') },
    entryPoints: [join(packageRoot, 'protocol/index.js')],
    outfile: join(out, 'protocol.js'),
    platform: 'browser',
  })
  await copyFile(join(paths.vscodeSource, 'LICENSE.txt'), join(out, 'LICENSE.txt'))
  await writeFile(join(out, 'ThirdPartyNotices.txt'), await getNotices([host.metafile, protocol.metafile]))
  await writeFile(join(out, 'build.json'), JSON.stringify(info))
  console.info(`[vscode-ext-host] built ${vscode.commit} into ${out}`)
}

if (import.meta.main) {
  await buildVscodeHost()
}
