// Launches the patched Lvce Editor app with an isolated profile: unique XDG
// directories, a unique Chromium user data directory and a temporary workspace.
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { _electron, type ElectronApplication, type Page } from 'playwright'
import { applicationName, paths, root } from '../scripts/Config.ts'
import { getExecutablePath } from '../scripts/prepareApp.ts'

export interface LaunchOptions {
  // Workspace files, relative path -> content.
  readonly files: Record<string, string>
  // Packages of this repository's node_modules that the workspace has installed.
  readonly packages?: readonly string[]
  readonly settings?: Record<string, unknown>
  readonly disabledExtensions?: readonly string[]
  // The app to start (default: the one with the shim host).
  readonly appPath?: string
}

export interface LaunchedApp extends AsyncDisposable {
  readonly app: ElectronApplication
  readonly page: Page
  readonly workspace: string
  readonly profile: string
  // Output of the Electron processes and browser console, for diagnostics.
  readonly logs: string[]
}

export interface VideoOptions {
  // Destination of the recorded .webm file, written when the video is stopped.
  readonly path: string
}

// Playwright's Electron launcher does not accept recordVideo, so the window is
// recorded with a page screencast. It is stopped before the app is closed, which
// finalizes the file without racing the shutdown.
const videoSize = { height: 720, width: 1280 }

// Resizes the main window's content area and waits until the page reports the same
// inner size, so the first screencast frames already show the full editor.
const setContentSize = async (app: ElectronApplication, page: Page, size: typeof videoSize): Promise<void> => {
  await app.evaluate(({ BrowserWindow }, { height, width }) => {
    BrowserWindow.getAllWindows()[0].setContentSize(width, height)
  }, size)
  const deadline = Date.now() + 10_000
  for (;;) {
    const inner = await page.evaluate(() => ({ height: window.innerHeight, width: window.innerWidth }))
    if (inner.width === size.width && inner.height === size.height) {
      return
    }
    if (Date.now() > deadline) {
      throw new Error(`Window did not resize to ${size.width}x${size.height}: ${JSON.stringify(inner)}`)
    }
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
}

export const launch = async (
  { appPath = paths.app, disabledExtensions = [], files, packages = [], settings = {} }: LaunchOptions,
  video?: VideoOptions,
): Promise<LaunchedApp> => {
  // Outside of this repository, so that the workspace is not inside a git checkout.
  const profile = await mkdtemp(join(tmpdir(), 'lvce-vscode-experiment-e2e-'))
  const workspace = join(profile, 'workspace')
  const xdg = {
    XDG_CACHE_HOME: join(profile, 'cache'),
    XDG_CONFIG_HOME: join(profile, 'config'),
    XDG_DATA_HOME: join(profile, 'data'),
    XDG_STATE_HOME: join(profile, 'state'),
  }
  // Claude Code and Codex keep sign-in state, settings and lock files in these
  // directories (by default ~/.claude and ~/.codex). Tests start signed out and
  // never touch the user's real ones.
  const agentHomes = {
    CLAUDE_CONFIG_DIR: join(profile, 'claude'),
    CODEX_HOME: join(profile, 'codex'),
  }
  for (const directory of [...Object.values(xdg), ...Object.values(agentHomes)]) {
    await mkdir(directory, { recursive: true })
  }
  await mkdir(workspace, { recursive: true })
  for (const [relativePath, content] of Object.entries(files)) {
    const path = join(workspace, relativePath)
    await mkdir(dirname(path), { recursive: true })
    await writeFile(path, content)
  }
  for (const name of packages) {
    const path = join(workspace, 'node_modules', name)
    await mkdir(dirname(path), { recursive: true })
    await symlink(join(root, 'node_modules', name), path)
  }
  const configDir = join(xdg.XDG_CONFIG_HOME, applicationName)
  await mkdir(configDir, { recursive: true })
  await writeFile(join(configDir, 'settings.json'), JSON.stringify(settings, null, 2))
  const extensionsDataDir = join(xdg.XDG_DATA_HOME, applicationName, 'extensions')
  await mkdir(extensionsDataDir, { recursive: true })
  await writeFile(
    join(extensionsDataDir, 'disabled-extensions.json'),
    JSON.stringify({ disabledExtensions, enabledExtensions: [] }, null, 2),
  )
  const env: Record<string, string> = {}
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined) {
      env[key] = value
    }
  }
  delete env.ELECTRON_RUN_AS_NODE
  // API keys would sign the agents in.
  for (const key of [
    'ANTHROPIC_API_KEY',
    'ANTHROPIC_AUTH_TOKEN',
    'CLAUDE_CODE_OAUTH_TOKEN',
    'OPENAI_API_KEY',
    'CODEX_API_KEY',
  ]) {
    delete env[key]
  }
  Object.assign(env, xdg, agentHomes)
  const app = await _electron.launch({
    args: ['--no-sandbox', `--user-data-dir=${join(profile, 'chromium')}`, workspace],
    env,
    executablePath: getExecutablePath(appPath),
    timeout: 60_000,
  })
  const logs: string[] = []
  const child = app.process()
  child.stdout?.on('data', (data) => logs.push(`[stdout] ${data}`))
  child.stderr?.on('data', (data) => logs.push(`[stderr] ${data}`))
  app.on('window', (window) => {
    window.on('console', (message) => logs.push(`[console.${message.type()}] ${message.text()}`))
    window.on('pageerror', (error) => logs.push(`[pageerror] ${error.stack || error}`))
  })
  let page: Page | undefined
  let videoActive = false
  const stopVideo = async () => {
    if (videoActive && page) {
      videoActive = false
      await page.screencast.stop()
    }
  }
  const dispose = async () => {
    try {
      await stopVideo()
    } finally {
      try {
        await Promise.race([app.close(), new Promise((resolve) => setTimeout(resolve, 10_000))])
      } finally {
        try {
          app.process().kill('SIGKILL')
        } catch {
          // already exited
        }
        await rm(profile, { force: true, maxRetries: 3, recursive: true })
      }
    }
  }
  try {
    // The app must use the isolated profile, never the user's real settings.
    const childXdg = await app.evaluate(() => ({
      CLAUDE_CONFIG_DIR: process.env.CLAUDE_CONFIG_DIR,
      CODEX_HOME: process.env.CODEX_HOME,
      XDG_CONFIG_HOME: process.env.XDG_CONFIG_HOME,
      XDG_DATA_HOME: process.env.XDG_DATA_HOME,
    }))
    if (
      childXdg.XDG_CONFIG_HOME !== xdg.XDG_CONFIG_HOME ||
      childXdg.XDG_DATA_HOME !== xdg.XDG_DATA_HOME ||
      childXdg.CLAUDE_CONFIG_DIR !== agentHomes.CLAUDE_CONFIG_DIR ||
      childXdg.CODEX_HOME !== agentHomes.CODEX_HOME
    ) {
      throw new Error(`Electron app did not use the isolated profile: ${JSON.stringify(childXdg)}`)
    }
    page = await app.firstWindow({ timeout: 60_000 })
    if (video) {
      // Electron opens the window at its default size (800x1024 on the CI screen), which
      // leaves the rest of the 1280x720 screencast grey. Size the content area first.
      await setContentSize(app, page, videoSize)
      await page.screencast.start({ path: video.path, size: videoSize })
      videoActive = true
    }
    return { app, logs, page, profile, workspace, [Symbol.asyncDispose]: dispose }
  } catch (error) {
    await dispose()
    throw error
  }
}
