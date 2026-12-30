// Creates the experimental application: downloads the pinned Lvce Editor .deb,
// unpacks it, applies checked string replacements and installs the bridge
// extension (with the VS Code extensions) as a builtin extension.
// Usage: node scripts/prepareApp.ts [--host=shim|vscode]
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import {
  applicationName,
  bridgeExtensionId,
  compatExtensionId,
  getLvceDownloadUrl,
  type HostKind,
  lvce,
  parseHostKind,
  paths,
} from './Config.ts'
import { download } from './Download.ts'
import { applyPatches, createPatches, registerStaticFiles } from './Patches.ts'

interface HostApp {
  readonly appPath: string
  readonly build: string
  readonly extensionDist: string
  readonly extensionId: string
  // Files loaded by the renderer and web workers. The node processes and the VS Code
  // extensions are read from disk and need no registration.
  readonly staticFiles: readonly string[]
}

const hostApps: Readonly<Record<HostKind, HostApp>> = {
  shim: {
    appPath: paths.app,
    build: 'npm run build',
    extensionDist: paths.extensionDist,
    extensionId: bridgeExtensionId,
    staticFiles: ['extension.json', 'package.json', 'dist/bridgeMain.js', 'dist/webviewWorkerMain.js'],
  },
  vscode: {
    appPath: paths.vscodeHostApp,
    build: 'npm run build:vscode-host',
    extensionDist: paths.compatExtensionDist,
    extensionId: compatExtensionId,
    staticFiles: ['extension.json', 'package.json', 'dist/bridgeMain.js', 'dist/compatWorkerMain.js'],
  },
}

export const getAppRoot = (appPath = paths.app): string => join(appPath, 'usr/lib/lvce/resources/app')

export const getExecutablePath = (appPath = paths.app): string => join(appPath, 'usr/lib/lvce/lvce')

const getStaticDirectory = async (appRoot: string): Promise<string> => {
  const entries = await readdir(join(appRoot, 'static'), { withFileTypes: true })
  const candidates = entries.filter(
    (entry) => entry.isDirectory() && existsSync(join(appRoot, 'static', entry.name, 'extensions')),
  )
  if (candidates.length !== 1) {
    throw new Error(`Expected exactly one static/<commit>/extensions directory, found ${candidates.length}`)
  }
  return join(appRoot, 'static', candidates[0].name)
}

export const prepareApp = async (host: HostKind = 'shim'): Promise<string> => {
  const { appPath, build, extensionDist, extensionId, staticFiles } = hostApps[host]
  if (!existsSync(join(extensionDist, 'extension.json'))) {
    throw new Error(`${extensionDist} is missing, run \`${build}\` first`)
  }
  const debPath = join(paths.cache, lvce.assetName)
  await download(getLvceDownloadUrl(), debPath, lvce.sha256)
  await rm(appPath, { force: true, recursive: true })
  await mkdir(appPath, { recursive: true })
  execFileSync('dpkg-deb', ['-x', debPath, appPath], { stdio: 'inherit' })
  const appRoot = getAppRoot(appPath)
  const results = await applyPatches(appRoot, createPatches(applicationName))
  for (const result of results) {
    console.info(`[prepare-app] patched ${result.name}: ${result.files.join(', ')}`)
  }
  const staticDirectory = await getStaticDirectory(appRoot)
  const target = join(staticDirectory, 'extensions', extensionId)
  await cp(extensionDist, target, { recursive: true })
  const configPath = join(appRoot, 'config.json')
  const config = JSON.parse(await readFile(configPath, 'utf8'))
  const patchedConfig = registerStaticFiles(config, basename(staticDirectory), extensionId, staticFiles)
  await writeFile(configPath, JSON.stringify(patchedConfig))
  console.info(`[prepare-app] registered ${staticFiles.length} static files in config.json`)
  await writeFile(join(appPath, 'lvce-version.txt'), `${lvce.version}\n`)
  console.info(`[prepare-app] installed ${extensionId} into ${target}`)
  console.info(`[prepare-app] executable: ${getExecutablePath(appPath)}`)
  return getExecutablePath(appPath)
}

if (import.meta.main) {
  await prepareApp(parseHostKind(process.argv.slice(2)))
}
