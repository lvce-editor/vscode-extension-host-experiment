// Commands that the Lvce Editor bridge extension invokes over JSON-RPC.
import { pathToFileURL } from 'node:url'
import { ExtensionHost, installVscodeModule } from './ExtensionHost.ts'
import * as LanguageFeatures from './LanguageFeatures.ts'
import type { LvceTheme } from './WebviewTheme.ts'

export interface InitializeOptions {
  readonly extensionsPath: string
  readonly workspaceFolder?: string
  readonly settings?: Record<string, unknown>
  readonly theme?: LvceTheme
}

// Settings applied below the user's settings:
// - The host sends no telemetry (`env.isTelemetryEnabled` is false). Like in
//   VS Code with telemetry turned off, extensions then skip their telemetry
//   opt-in prompts. The YAML extension otherwise schedules a prompt retry
//   every 24 hours, which keeps the Node process alive.
// - Even Better TOML 0.21.2 cannot decode the current schema catalog and then
//   publishes no diagnostics at all, so its schema support is disabled.
export const defaultSettings: Record<string, unknown> = {
  'evenBetterToml.schema.enabled': false,
  'telemetry.telemetryLevel': 'off',
}

const state: { host: ExtensionHost | undefined; starting: Promise<ExtensionHost> | undefined } = {
  host: undefined,
  starting: undefined,
}

// Lvce Editor passes file uris or absolute paths, depending on the caller.
export const toUri = (uriOrPath: string): string => {
  if (uriOrPath.startsWith('/')) {
    return pathToFileURL(uriOrPath).href
  }
  return uriOrPath
}

const toPath = (uriOrPath: string | undefined): string | undefined => {
  if (!uriOrPath) {
    return undefined
  }
  if (uriOrPath.startsWith('file://')) {
    return decodeURIComponent(new URL(uriOrPath).pathname)
  }
  return uriOrPath.startsWith('/') ? uriOrPath : undefined
}

export const initialize = async (options: InitializeOptions): Promise<void> => {
  if (state.starting) {
    await state.starting
    return
  }
  state.starting = (async () => {
    const workspaceFolder = toPath(options.workspaceFolder)
    const host = new ExtensionHost({
      extensionsPath: options.extensionsPath,
      log: (message) => console.error(message),
      settings: { ...defaultSettings, ...options.settings },
      ...(workspaceFolder && { workspaceFolder }),
    })
    host.setTheme(options.theme)
    installVscodeModule(host)
    // Child processes forked by language clients must run as Node, not Electron.
    process.env.ELECTRON_RUN_AS_NODE = '1'
    await host.start()
    state.host = host
    return host
  })()
  await state.starting
}

const getHost = async (): Promise<ExtensionHost> => {
  if (!state.starting) {
    throw new Error('VS Code extension host is not initialized')
  }
  return state.starting
}

export const provideCompletions = async (uri: string, languageId: string, text: string, offset: number) => {
  return LanguageFeatures.provideCompletions(await getHost(), toUri(uri), languageId, text, offset)
}

export const provideDiagnostics = async (uri: string, languageId: string, text: string) => {
  return LanguageFeatures.provideDiagnostics(await getHost(), toUri(uri), languageId, text)
}

export const provideHover = async (uri: string, languageId: string, text: string, offset: number) => {
  return LanguageFeatures.provideHover(await getHost(), toUri(uri), languageId, text, offset)
}

// Commands contributed by VS Code extensions, for the bridge's command picker.
export const getCommands = async () => {
  return (await getHost()).getContributedCommands()
}

export const runCommand = async (id: string) => {
  const result = await (await getHost()).runCommand(id)
  // Only serializable results can be returned over JSON-RPC.
  try {
    return JSON.parse(JSON.stringify(result) ?? 'null')
  } catch {
    return null
  }
}

// Webview views contributed by VS Code extensions, for the bridge's view picker.
export const getViews = async () => {
  return (await getHost()).getContributedViews().filter((view) => view.type === 'webview')
}

export const showView = async (viewId: string) => {
  return (await getHost()).showWebviewView(viewId)
}

// Resolves when webview panels need to be opened or closed in Lvce Editor. The
// bridge calls this in a loop, because the Node process cannot call the bridge.
export const waitForWindowEvents = async () => {
  return (await getHost()).webviews.waitForWindowEvents()
}

// Lvce Editor's active color theme, sent before a webview opens and as the
// answer to a `theme` window event. Without a theme, the last one is kept.
export const setTheme = async (theme?: LvceTheme) => {
  const host = await getHost()
  if (theme) {
    host.setTheme(theme)
  } else {
    host.webviews.setTheme(host.webviews.theme)
  }
}

export const getStatus = async () => {
  const host = state.host
  if (!host) {
    return { initialized: false }
  }
  return {
    extensions: host.descriptions.map((description) => ({ active: host.isActive(description.id), id: description.id })),
    initialized: true,
    logs: host.logs.slice(-200),
    missingApi: [...host.missingApi],
    webviewPanels: host.webviews.panels.map((panel) => ({
      kind: panel.kind,
      title: panel.title,
      viewType: panel.viewType,
      visible: panel.visible,
    })),
  }
}

export const commandMap = {
  'VscodeExtensionHost.getCommands': getCommands,
  'VscodeExtensionHost.getStatus': getStatus,
  'VscodeExtensionHost.getViews': getViews,
  'VscodeExtensionHost.initialize': initialize,
  'VscodeExtensionHost.provideCompletions': provideCompletions,
  'VscodeExtensionHost.provideDiagnostics': provideDiagnostics,
  'VscodeExtensionHost.provideHover': provideHover,
  'VscodeExtensionHost.runCommand': runCommand,
  'VscodeExtensionHost.setTheme': setTheme,
  'VscodeExtensionHost.showView': showView,
  'VscodeExtensionHost.waitForWindowEvents': waitForWindowEvents,
}
