// Creates the experimental application: downloads the pinned Lvce Editor .deb,
// unpacks it, applies checked string replacements and installs the bridge
// extension (with the VS Code extensions) as a builtin extension.
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { applicationName, bridgeExtensionId, getLvceDownloadUrl, lvce, paths } from './Config.ts'
import { download } from './Download.ts'
import { applyPatches, createPatches, registerStaticFiles } from './Patches.ts'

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

export const prepareApp = async (): Promise<string> => {
  if (!existsSync(join(paths.extensionDist, 'extension.json'))) {
    throw new Error('dist/extension is missing, run `npm run build` first')
  }
  const debPath = join(paths.cache, lvce.assetName)
  await download(getLvceDownloadUrl(), debPath, lvce.sha256)
  await rm(paths.app, { force: true, recursive: true })
  await mkdir(paths.app, { recursive: true })
  execFileSync('dpkg-deb', ['-x', debPath, paths.app], { stdio: 'inherit' })
  const appRoot = getAppRoot()
  const results = await applyPatches(appRoot, createPatches(applicationName))
  for (const result of results) {
    console.info(`[prepare-app] patched ${result.name}: ${result.files.join(', ')}`)
  }
  const staticDirectory = await getStaticDirectory(appRoot)
  const target = join(staticDirectory, 'extensions', bridgeExtensionId)
  await cp(paths.extensionDist, target, { recursive: true })
  // Files loaded by the renderer and extension host worker. The node process
  // and the VS Code extensions are read from disk and need no registration.
  const staticFiles = ['extension.json', 'package.json', 'dist/bridgeMain.js', 'dist/webviewWorkerMain.js']
  const configPath = join(appRoot, 'config.json')
  const config = JSON.parse(await readFile(configPath, 'utf8'))
  const patchedConfig = registerStaticFiles(config, basename(staticDirectory), bridgeExtensionId, staticFiles)
  await writeFile(configPath, JSON.stringify(patchedConfig))
  console.info(`[prepare-app] registered ${staticFiles.length} static files in config.json`)
  await writeFile(join(paths.app, 'lvce-version.txt'), `${lvce.version}\n`)
  console.info(`[prepare-app] installed ${bridgeExtensionId} into ${target}`)
  console.info(`[prepare-app] executable: ${getExecutablePath()}`)
  return getExecutablePath()
}

if (import.meta.main) {
  await prepareApp()
}
