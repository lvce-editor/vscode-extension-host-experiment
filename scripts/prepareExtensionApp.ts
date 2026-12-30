// Creates an app with VS Code's own extension host and one VS Code extension:
//   .tmp/extension-apps/<id>
// The app is a copy of .tmp/app-base made of hard links, so it needs little space.
// Usage: node scripts/prepareExtensionApp.ts <id>...
// Needs the code of the compat extension: npm run build:vscode-host -- --code-only
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { cp, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join, posix } from 'node:path'
import { createExtensionContributions, renderConfig } from '../packages/vscode-compat-bridge/src/Config.ts'
import {
  convertColorTheme,
  mergeColorThemes,
  type VscodeColorTheme,
} from '../packages/vscode-compat-bridge/src/ColorTheme.ts'
import { convertIconTheme } from '../packages/vscode-compat-bridge/src/IconTheme.ts'
import { createManifest, type Theme, type Themes } from '../packages/vscode-compat-bridge/src/Manifest.ts'
import { type InstalledExtension, readExtensions } from '../packages/vscode-ext-host/src/Extensions.ts'
import { parseJsonWithComments } from '../packages/vscode-ext-host/src/Json.ts'
import { compatExtensionId, lvce, paths } from './Config.ts'
import { downloadVscodeExtensions } from './downloadVscodeExtensions.ts'
import { getSuiteExtensions, loadSuite } from './extensionSuites.ts'
import { compatStaticFiles, getExtensionPath, registerExtensionFiles, unpackApp } from './prepareApp.ts'

const readTheme = async (path: string): Promise<any> => parseJsonWithComments(await readFile(path, 'utf8'))

const readColorTheme = async (path: string): Promise<VscodeColorTheme> => {
  const { include, ...theme } = await readTheme(path)
  return include ? mergeColorThemes(await readColorTheme(posix.join(posix.dirname(path), include)), theme) : theme
}

const themeTypes: Readonly<Record<string, string>> = {
  'hc-black': 'dark',
  'hc-light': 'light',
  vs: 'light',
  'vs-dark': 'dark',
}

const convertThemes = async (extensions: readonly InstalledExtension[], target: string): Promise<Themes> => {
  const colorThemes: Theme[] = []
  const iconThemes: Theme[] = []
  await mkdir(join(target, 'themes'), { recursive: true })
  for (const { manifest, path } of extensions) {
    const folder = posix.relative(target, path)
    for (const theme of manifest.contributes?.themes ?? []) {
      const file = `themes/color-${colorThemes.length}.json`
      const converted = convertColorTheme(
        await readColorTheme(posix.join(path, theme.path)),
        themeTypes[theme.uiTheme] ?? 'dark',
      )
      await writeFile(join(target, file), JSON.stringify(converted))
      colorThemes.push({ id: theme.id ?? theme.label, label: theme.label, path: file })
    }
    for (const theme of manifest.contributes?.iconThemes ?? []) {
      const file = `themes/icon-${iconThemes.length}.json`
      const themeFolder = posix.join('/', folder, posix.dirname(theme.path))
      const converted = convertIconTheme(await readTheme(posix.join(path, theme.path)), (iconPath) =>
        posix.join(themeFolder, iconPath),
      )
      await writeFile(join(target, file), JSON.stringify(converted))
      iconThemes.push({ id: theme.id, label: theme.label, path: file })
    }
  }
  return { colorThemes, iconThemes }
}

export const getExtensionAppPath = (id: string): string => join(paths.extensionApps, id)

const prepareBaseApp = async (): Promise<void> => {
  const versionPath = join(paths.baseApp, 'lvce-version.txt')
  if (existsSync(versionPath) && (await readFile(versionPath, 'utf8')).trim() === lvce.version) {
    return
  }
  const partial = `${paths.baseApp}.partial`
  await unpackApp(partial)
  await rm(paths.baseApp, { force: true, recursive: true })
  await rename(partial, paths.baseApp)
}

export const prepareExtensionApp = async (id: string): Promise<string> => {
  if (!existsSync(join(paths.compatExtensionDist, 'dist/bridgeMain.js'))) {
    throw new Error(`${paths.compatExtensionDist} is missing, run \`npm run build:vscode-host -- --code-only\` first`)
  }
  const suite = await loadSuite(id)
  const appPath = getExtensionAppPath(id)
  await rm(appPath, { force: true, recursive: true })
  await mkdir(paths.extensionApps, { recursive: true })
  execFileSync('cp', ['-al', paths.baseApp, appPath], { stdio: 'inherit' })
  const target = await getExtensionPath(appPath, compatExtensionId)
  for (const directory of ['dist', 'node']) {
    await cp(join(paths.compatExtensionDist, directory), join(target, directory), { recursive: true })
  }
  await cp(join(paths.compatExtensionDist, 'package.json'), join(target, 'package.json'))
  const extensionsPath = join(target, 'vscode-extensions')
  await downloadVscodeExtensions(getSuiteExtensions(suite), extensionsPath)
  const extensions = await readExtensions(extensionsPath)
  const contributions = createExtensionContributions(extensions.map(({ manifest }) => manifest))
  const themes = await convertThemes(extensions, target)
  await writeFile(join(target, 'dist/bridgeConfig.js'), renderConfig(contributions.config))
  const manifest = createManifest(compatExtensionId, contributions, themes)
  await writeFile(join(target, 'extension.json'), `${JSON.stringify(manifest, null, 2)}\n`)
  const themeFiles = [...themes.colorThemes, ...themes.iconThemes].map(({ path }) => path)
  await registerExtensionFiles(appPath, compatExtensionId, [...compatStaticFiles, ...themeFiles])
  return appPath
}

if (import.meta.main) {
  const ids = process.argv.slice(2)
  if (ids.length === 0) {
    throw new Error('Usage: node scripts/prepareExtensionApp.ts <id>...')
  }
  await prepareBaseApp()
  for (const id of ids) {
    console.info(`[prepare-extension-app] ${await prepareExtensionApp(id)}`)
  }
}
