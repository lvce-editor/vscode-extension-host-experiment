// A small, Node-based subset of the VS Code extension host. It loads VS Code
// extensions from disk, provides a `vscode` module to them and exposes the
// registered language features to Lvce Editor through plain functions.
import childProcess, { type ChildProcess } from 'node:child_process'
import { readdirSync, readFileSync, existsSync } from 'node:fs'
import * as fs from 'node:fs/promises'
import Module, { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, relative, sep } from 'node:path'
import { matchesGlob } from './Glob.ts'
import { TextDocument } from './TextDocument.ts'
import * as Types from './VscodeTypes.ts'
import { parseContainerIcon, type WebviewIcon } from './WebviewIcons.ts'
import { createWebviewPanelApi, createWebviewViewApi, type WebviewPanelState, Webviews } from './Webviews.ts'
import { createWebviewTheme, type LvceTheme } from './WebviewTheme.ts'

const { CancellationTokenSource, Disposable, EventEmitter, Uri } = Types
type Uri = Types.Uri

export interface ExtensionDescription {
  readonly id: string
  readonly path: string
  readonly packageJSON: any
}

interface ActivatedExtension {
  readonly description: ExtensionDescription
  readonly exports: unknown
  readonly context: any
  readonly module: any
}

export interface ProviderRegistration<T> {
  readonly selector: any
  readonly provider: T
  readonly extra: readonly any[]
  readonly extensionId: string
}

interface WebviewViewProviderRegistration {
  readonly provider: any
  readonly options: any
  readonly extensionPath: string | undefined
}

// A view in `contributes.views`, for example the Claude Code or Codex chat.
export interface ContributedView {
  readonly id: string
  readonly name: string
  readonly containerId: string
  readonly type: string
  readonly extensionId: string
}

export interface ExtensionHostOptions {
  readonly extensionsPath: string
  readonly workspaceFolder?: string
  readonly storagePath?: string
  readonly settings?: Record<string, unknown>
  readonly log?: (message: string) => void
}

const getExtensionId = (packageJSON: any): string => {
  return `${packageJSON.publisher}.${packageJSON.name}`
}

const nlsPattern = /^%(.+)%$/

// package.json strings like "%html.format.enable.desc%" refer to package.nls.json.
const localize = (value: any, nls: Record<string, string>): any => {
  if (typeof value === 'string') {
    const match = nlsPattern.exec(value)
    if (match && typeof nls[match[1]] === 'string') {
      return nls[match[1]]
    }
    return value
  }
  if (Array.isArray(value)) {
    return value.map((item) => localize(item, nls))
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, localize(item, nls)]))
  }
  return value
}

const readPackageJson = (path: string): any => {
  const packageJSON = JSON.parse(readFileSync(join(path, 'package.json'), 'utf8'))
  const nlsPath = join(path, 'package.nls.json')
  if (!existsSync(nlsPath)) {
    return packageJSON
  }
  const nls = JSON.parse(readFileSync(nlsPath, 'utf8'))
  return localize(packageJSON, nls)
}

export const scanExtensions = (extensionsPath: string): ExtensionDescription[] => {
  if (!existsSync(extensionsPath)) {
    return []
  }
  const descriptions: ExtensionDescription[] = []
  for (const dirent of readdirSync(extensionsPath, { withFileTypes: true })) {
    if (!dirent.isDirectory()) {
      continue
    }
    const path = join(extensionsPath, dirent.name)
    if (!existsSync(join(path, 'package.json'))) {
      continue
    }
    const packageJSON = readPackageJson(path)
    descriptions.push({ id: getExtensionId(packageJSON), packageJSON, path })
  }
  return descriptions
}

const deactivateTimeout = 5000

const withTimeout = async <T>(promise: Promise<T>, timeout: number): Promise<T> => {
  let timer: NodeJS.Timeout | undefined
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`timed out after ${timeout}ms`)), timeout)
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}

// Like VS Code, contributed languages, commands and views imply
// `onLanguage:<id>`, `onCommand:<id>` and `onView:<id>` activation events, so
// extensions may omit them.
export const getActivationEvents = ({ packageJSON }: Pick<ExtensionDescription, 'packageJSON'>): string[] => {
  const events = new Set<string>(packageJSON.activationEvents || [])
  for (const language of packageJSON.contributes?.languages || []) {
    if (language?.id) {
      events.add(`onLanguage:${language.id}`)
    }
  }
  for (const command of packageJSON.contributes?.commands || []) {
    if (command?.command) {
      events.add(`onCommand:${command.command}`)
    }
  }
  for (const views of Object.values<any>(packageJSON.contributes?.views || {})) {
    for (const view of Array.isArray(views) ? views : []) {
      if (view?.id) {
        events.add(`onView:${view.id}`)
      }
    }
  }
  return [...events]
}

const getConfigurationDefaults = (descriptions: readonly ExtensionDescription[]): Record<string, unknown> => {
  const defaults: Record<string, unknown> = Object.create(null)
  for (const { packageJSON } of descriptions) {
    const configuration = packageJSON.contributes?.configuration
    const sections = Array.isArray(configuration) ? configuration : configuration ? [configuration] : []
    for (const section of sections) {
      for (const [key, schema] of Object.entries<any>(section.properties || {})) {
        if (schema && 'default' in schema) {
          defaults[key] = schema.default
        }
      }
    }
    for (const [key, value] of Object.entries(packageJSON.contributes?.configurationDefaults || {})) {
      defaults[key] = value
    }
  }
  return defaults
}

const isObject = (value: unknown): value is Record<string, unknown> => {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

// Returns a nested object for a dotted section, merging flat keys like
// `html.suggest.html5` and object values like `[html]`.
const getSectionValue = (values: Record<string, unknown>, section: string): unknown => {
  if (section in values && !isObject(values[section])) {
    return values[section]
  }
  const result: Record<string, unknown> = isObject(values[section]) ? structuredClone(values[section]) : {}
  let found = section in values
  const prefix = `${section}.`
  for (const [key, value] of Object.entries(values)) {
    if (!key.startsWith(prefix)) {
      continue
    }
    found = true
    const parts = key.slice(prefix.length).split('.')
    let target = result
    for (const part of parts.slice(0, -1)) {
      if (!isObject(target[part])) {
        target[part] = {}
      }
      target = target[part] as Record<string, unknown>
    }
    target[parts.at(-1)!] = value
  }
  return found ? result : undefined
}

const createMemento = () => {
  const values = new Map<string, unknown>()
  return {
    get(key: string, defaultValue?: unknown) {
      return values.has(key) ? values.get(key) : defaultValue
    },
    keys() {
      return [...values.keys()]
    },
    setKeysForSync() {},
    update(key: string, value: unknown) {
      if (value === undefined) {
        values.delete(key)
      } else {
        values.set(key, value)
      }
      return Promise.resolve()
    },
  }
}

const createLogOutputChannel = (name: string, log: (message: string) => void) => {
  const write =
    (level: string) =>
    (message: unknown, ...args: unknown[]) => {
      log(`[${name}] [${level}] ${String(message)}${args.length > 0 ? ` ${args.map(String).join(' ')}` : ''}`)
    }
  const onDidChangeLogLevel = new EventEmitter<number>()
  return {
    append: (value: string) => log(`[${name}] ${value}`),
    appendLine: (value: string) => log(`[${name}] ${value}`),
    clear() {},
    debug: write('debug'),
    dispose() {},
    error: write('error'),
    hide() {},
    info: write('info'),
    logLevel: 2,
    name,
    onDidChangeLogLevel: onDidChangeLogLevel.event,
    replace: (value: string) => log(`[${name}] ${value}`),
    show() {},
    trace: write('trace'),
    warn: write('warn'),
  }
}

const createFileSystem = () => {
  const toPath = (uri: Uri): string => {
    if (uri.scheme !== 'file') {
      throw Types.FileSystemError.Unavailable(uri)
    }
    return uri.fsPath
  }
  const wrap = async <T>(uri: Uri, fn: () => Promise<T>): Promise<T> => {
    try {
      return await fn()
    } catch (error) {
      if (error && error.code === 'ENOENT') {
        throw Types.FileSystemError.FileNotFound(uri)
      }
      throw error
    }
  }
  const getType = (stats: { isFile(): boolean; isDirectory(): boolean; isSymbolicLink(): boolean }): number => {
    if (stats.isSymbolicLink()) {
      return Types.FileType.SymbolicLink
    }
    if (stats.isDirectory()) {
      return Types.FileType.Directory
    }
    if (stats.isFile()) {
      return Types.FileType.File
    }
    return Types.FileType.Unknown
  }
  return {
    copy: (source: Uri, target: Uri) => wrap(source, () => fs.cp(toPath(source), toPath(target), { recursive: true })),
    createDirectory: (uri: Uri) => wrap(uri, async () => void (await fs.mkdir(toPath(uri), { recursive: true }))),
    delete: (uri: Uri, options?: { recursive?: boolean }) =>
      wrap(uri, () => fs.rm(toPath(uri), { force: false, recursive: !!options?.recursive })),
    isWritableFileSystem: (scheme: string) => scheme === 'file',
    readDirectory: (uri: Uri) =>
      wrap(uri, async () => {
        const dirents = await fs.readdir(toPath(uri), { withFileTypes: true })
        return dirents.map((dirent) => [dirent.name, getType(dirent)])
      }),
    readFile: (uri: Uri) => wrap(uri, async () => new Uint8Array(await fs.readFile(toPath(uri)))),
    rename: (source: Uri, target: Uri) => wrap(source, () => fs.rename(toPath(source), toPath(target))),
    stat: (uri: Uri) =>
      wrap(uri, async () => {
        const stats = await fs.lstat(toPath(uri))
        return {
          ctime: stats.ctimeMs,
          mtime: stats.mtimeMs,
          permissions: undefined,
          size: stats.size,
          type: getType(stats),
        }
      }),
    writeFile: (uri: Uri, content: Uint8Array) => wrap(uri, () => fs.writeFile(toPath(uri), content)),
  }
}

// Members that are probed by module loaders and promise resolution; they must
// stay undefined instead of becoming stubs.
const nonStubProperties = new Set(['then', 'default', '__esModule', 'toJSON', 'constructor', 'prototype', 'inspect'])

// Unknown `vscode` members become logged no-op stubs. This keeps the
// experiment running and records which API surface is still missing.
const withFallback = <T extends object>(name: string, target: T, onMissing: (path: string) => void): T => {
  return new Proxy(target, {
    get(object, property, receiver) {
      if (typeof property === 'symbol' || property in object || nonStubProperties.has(property)) {
        return Reflect.get(object, property, receiver)
      }
      const path = `${name}.${property}`
      onMissing(path)
      if (/^on[A-Z]/.test(property)) {
        return Types.noneEvent
      }
      if (/^[A-Z]/.test(property)) {
        // Enums and classes: a constructible stub that is also a property bag.
        const Stub = class {}
        Object.defineProperty(Stub, 'name', { value: property })
        return Stub
      }
      return () => new Disposable(() => {})
    },
  })
}

export class ExtensionHost {
  readonly descriptions: ExtensionDescription[]
  readonly documents = new Map<string, TextDocument>()
  readonly completionProviders: ProviderRegistration<any>[] = []
  readonly providers = new Map<string, ProviderRegistration<any>[]>()
  readonly diagnosticCollections = new Set<any>()
  readonly missingApi = new Set<string>()
  readonly logs: string[] = []
  readonly commands = new Map<string, (...args: any[]) => any>()
  readonly onDidChangeDiagnostics = new EventEmitter<{ uris: Uri[] }>()
  // Processes started by extensions, such as language servers.
  readonly childProcesses = new Set<ChildProcess>()
  readonly webviews: Webviews
  // Registered with `window.registerWebviewViewProvider`.
  readonly webviewViewProviders = new Map<string, WebviewViewProviderRegistration>()
  // Resolved webview views, by view id. Each one is shown as an editor tab.
  readonly webviewViews = new Map<string, WebviewPanelState>()
  readonly #showingViews = new Map<string, Promise<boolean>>()
  readonly #onDidRegisterWebviewViewProvider = new EventEmitter<string>()
  readonly #activated = new Map<string, Promise<ActivatedExtension | undefined>>()
  readonly #options: ExtensionHostOptions
  readonly #configurationDefaults: Record<string, unknown>
  readonly #settings: Record<string, unknown>
  readonly #onDidOpenTextDocument = new EventEmitter<TextDocument>()
  readonly #onDidChangeTextDocument = new EventEmitter<any>()
  readonly #onDidCloseTextDocument = new EventEmitter<TextDocument>()
  readonly #onDidSaveTextDocument = new EventEmitter<TextDocument>()
  readonly #onDidChangeConfiguration = new EventEmitter<any>()
  readonly #onDidChangeTabs = new EventEmitter<any>()
  readonly #onDidChangeActiveTextEditor = new EventEmitter<any>()
  readonly #onDidChangeVisibleTextEditors = new EventEmitter<any>()
  readonly #onDidChangeActiveColorTheme = new EventEmitter<{ kind: number }>()
  readonly #languageIds = new Set<string>()
  #activeDocument: TextDocument | undefined
  #lastChangeTime = 0
  #isDisposed = false
  readonly vscode: any

  constructor(options: ExtensionHostOptions) {
    this.#options = options
    this.descriptions = scanExtensions(options.extensionsPath)
    this.#configurationDefaults = getConfigurationDefaults(this.descriptions)
    this.#settings = { ...options.settings }
    for (const { packageJSON } of this.descriptions) {
      for (const language of packageJSON.contributes?.languages || []) {
        this.#languageIds.add(language.id)
      }
    }
    this.webviews = new Webviews({
      getWorkspaceFolders: () => (options.workspaceFolder ? [options.workspaceFolder] : []),
      log: (message) => this.log(message),
    })
    this.vscode = this.#createApi()
  }

  // Applies to webviews that load from now on.
  setTheme(theme: LvceTheme | undefined): void {
    const { kind } = this.webviews.theme
    this.webviews.setTheme(createWebviewTheme(theme))
    if (this.webviews.theme.kind !== kind) {
      this.#onDidChangeActiveColorTheme.fire({ kind: this.webviews.theme.kind })
    }
  }

  log(message: string): void {
    this.logs.push(message)
    if (this.logs.length > 2000) {
      this.logs.splice(0, this.logs.length - 2000)
    }
    this.#options.log?.(message)
  }

  #onMissing = (path: string): void => {
    if (!this.missingApi.has(path)) {
      this.missingApi.add(path)
      this.log(`[vscode-extension-host] missing API: ${path}`)
    }
  }

  // Starts extensions that use `*`, `onStartupFinished` or `workspaceContains`.
  async start(): Promise<void> {
    const startupEvents = ['*', 'onStartupFinished']
    await Promise.all(
      this.descriptions
        .filter((description) =>
          getActivationEvents(description).some(
            (event: string) => startupEvents.includes(event) || event.startsWith('workspaceContains:'),
          ),
        )
        .map((description) => this.activate(description.id)),
    )
  }

  // `onLanguage` without a language id matches every `onLanguage:<id>` event.
  async activateByEvent(event: string): Promise<void> {
    const isLanguageEvent = event.startsWith('onLanguage:')
    await Promise.all(
      this.descriptions
        .filter((description) =>
          getActivationEvents(description).some(
            (candidate) => candidate === event || (isLanguageEvent && candidate === 'onLanguage'),
          ),
        )
        .map((description) => this.activate(description.id)),
    )
  }

  activate(id: string): Promise<ActivatedExtension | undefined> {
    let activation = this.#activated.get(id)
    if (!activation) {
      activation = this.#activate(id)
      this.#activated.set(id, activation)
    }
    return activation
  }

  isActive(id: string): boolean {
    return this.#activated.has(id)
  }

  async #activate(id: string): Promise<ActivatedExtension | undefined> {
    const description = this.descriptions.find((candidate) => candidate.id === id)
    if (!description) {
      throw new Error(`Extension ${id} not found`)
    }
    for (const dependency of description.packageJSON.extensionDependencies || []) {
      if (this.descriptions.some((candidate) => candidate.id === dependency)) {
        await this.activate(dependency)
      }
    }
    const { main } = description.packageJSON
    if (!main) {
      return undefined
    }
    // `window.createWebviewPanel` is synchronous and needs the server's origin.
    await this.webviews.listen()
    this.log(`[vscode-extension-host] activating ${id}`)
    const require = createRequire(join(description.path, 'package.json'))
    const module = require(join(description.path, main))
    const context = this.#createContext(description)
    const exports = await module.activate?.(context)
    this.log(`[vscode-extension-host] activated ${id}`)
    return { context, description, exports, module }
  }

  get isDisposed(): boolean {
    return this.#isDisposed
  }

  async dispose(): Promise<void> {
    this.#isDisposed = true
    for (const activation of this.#activated.values()) {
      const activated = await activation.catch(() => undefined)
      if (!activated) {
        continue
      }
      try {
        await withTimeout(Promise.resolve(activated.module.deactivate?.()), deactivateTimeout)
      } catch (error) {
        this.log(`[vscode-extension-host] deactivate of ${activated.description.id} failed: ${error}`)
      }
      for (const subscription of activated.context.subscriptions) {
        try {
          subscription?.dispose()
        } catch {
          // ignore
        }
      }
    }
    // VS Code ends the extension host process, which also ends language
    // servers of extensions that do not stop them in `deactivate`.
    for (const child of this.childProcesses) {
      child.kill()
    }
    this.childProcesses.clear()
    await this.webviews.dispose()
  }

  // The extension whose code is calling the API, found by its stack frames.
  getCallingExtension(): ExtensionDescription | undefined {
    const stack = new Error().stack || ''
    for (const description of this.descriptions) {
      if (stack.includes(description.path + sep)) {
        return description
      }
    }
    return undefined
  }

  // Commands that extensions contribute in their package.json, for the bridge's command picker.
  getContributedCommands(): { id: string; title: string; extensionId: string }[] {
    const commands: { id: string; title: string; extensionId: string }[] = []
    for (const { id: extensionId, packageJSON } of this.descriptions) {
      for (const command of packageJSON.contributes?.commands || []) {
        if (!command?.command || typeof command.title !== 'string') {
          continue
        }
        const title = command.category ? `${command.category}: ${command.title}` : command.title
        commands.push({ extensionId, id: command.command, title })
      }
    }
    return commands
  }

  // Views of all extensions, from `contributes.views`.
  getContributedViews(): ContributedView[] {
    const views: ContributedView[] = []
    for (const { id: extensionId, packageJSON } of this.descriptions) {
      for (const [containerId, items] of Object.entries<any>(packageJSON.contributes?.views || {})) {
        for (const view of Array.isArray(items) ? items : []) {
          if (view?.id) {
            const name = typeof view.name === 'string' ? view.name : view.id
            views.push({ containerId, extensionId, id: view.id, name, type: view.type || 'tree' })
          }
        }
      }
    }
    return views
  }

  #getViewContainerIcon(containerId: string | undefined): WebviewIcon | undefined {
    for (const { packageJSON, path } of this.descriptions) {
      // One list for each location, for example `activitybar` and `secondarySidebar`.
      for (const containers of Object.values<any>(packageJSON.contributes?.viewsContainers || {})) {
        const container = Array.isArray(containers) && containers.find((item) => item?.id === containerId)
        if (container) {
          return parseContainerIcon(path, container.icon)
        }
      }
    }
    return undefined
  }

  // Waits until an extension registers a provider for the view, at most `timeout` ms.
  async #waitForWebviewViewProvider(viewId: string, timeout: number): Promise<boolean> {
    if (this.webviewViewProviders.has(viewId)) {
      return true
    }
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        listener.dispose()
        resolve(false)
      }, timeout)
      timer.unref()
      const listener = this.#onDidRegisterWebviewViewProvider.event((id) => {
        if (id === viewId) {
          clearTimeout(timer)
          listener.dispose()
          resolve(true)
        }
      })
    })
  }

  // Shows a webview view like VS Code's `<viewId>.focus` command: activates
  // the extension with `onView:<viewId>`, creates the view and lets the
  // provider resolve it. Returns false if no provider is registered.
  showWebviewView(viewId: string, { timeout = 10_000 } = {}): Promise<boolean> {
    const existing = this.webviewViews.get(viewId)
    if (existing && !existing.isDisposed) {
      this.webviews.reveal(existing)
      return Promise.resolve(true)
    }
    let showing = this.#showingViews.get(viewId)
    if (!showing) {
      showing = this.#showWebviewView(viewId, timeout).finally(() => {
        this.#showingViews.delete(viewId)
      })
      this.#showingViews.set(viewId, showing)
    }
    return showing
  }

  async #showWebviewView(viewId: string, timeout: number): Promise<boolean> {
    await this.activateByEvent(`onView:${viewId}`)
    if (!(await this.#waitForWebviewViewProvider(viewId, timeout))) {
      this.log(`[webviews] no provider is registered for view ${viewId}`)
      return false
    }
    const registration = this.webviewViewProviders.get(viewId)!
    const contributed = this.getContributedViews().find((view) => view.id === viewId)
    await this.webviews.listen()
    const view = this.webviews.createPanel({
      extensionPath: registration.extensionPath || this.#options.extensionsPath,
      icon: this.#getViewContainerIcon(contributed?.containerId),
      kind: 'view',
      options: { retainContextWhenHidden: Boolean(registration.options?.webviewOptions?.retainContextWhenHidden) },
      title: contributed?.name || viewId,
      viewType: viewId,
    })
    // Like VS Code, scripts stay disabled until the provider sets `webview.options`.
    view.options = {}
    this.webviewViews.set(viewId, view)
    view.onDidDispose.event(() => {
      if (this.webviewViews.get(viewId) === view) {
        this.webviewViews.delete(viewId)
      }
    })
    const api = createWebviewViewApi(this.webviews, view)
    const source = new CancellationTokenSource()
    this.log(`[webviews] resolving view ${viewId}`)
    await registration.provider.resolveWebviewView(api, { state: undefined }, source.token)
    return true
  }

  // Like `workbench.view.extension.<containerId>`: shows the container's webview views.
  async showViewContainer(containerId: string): Promise<boolean> {
    const views = this.getContributedViews().filter(
      (view) => view.containerId === containerId && view.type === 'webview',
    )
    // Views whose `when` clause hides them never get a provider, so they are not waited for long.
    const results = await Promise.all(views.map((view) => this.showWebviewView(view.id, { timeout: 2000 })))
    return results.some(Boolean)
  }

  // Runs a command like VS Code does from the command palette: activates its extension first.
  async runCommand(id: string, ...args: any[]): Promise<any> {
    this.log(`[vscode-extension-host] running command ${id}`)
    await this.activateByEvent(`onCommand:${id}`)
    return this.executeCommand(id, ...args)
  }

  #createContext(description: ExtensionDescription): any {
    const storageRoot = this.#options.storagePath || join(tmpdir(), 'lvce-vscode-extension-host')
    const extensionUri = Uri.file(description.path)
    const globalStorageUri = Uri.file(join(storageRoot, 'global', description.id))
    const storageUri = Uri.file(join(storageRoot, 'workspace', description.id))
    const logUri = Uri.file(join(storageRoot, 'logs', description.id))
    return {
      asAbsolutePath: (relativePath: string) => join(description.path, relativePath),
      environmentVariableCollection: {
        append() {},
        clear() {},
        delete() {},
        forEach() {},
        get() {
          return undefined
        },
        getScoped() {
          return this
        },
        prepend() {},
        replace() {},
      },
      extension: this.#createExtension(description),
      extensionMode: 1,
      extensionPath: description.path,
      extensionUri,
      globalState: createMemento(),
      globalStoragePath: globalStorageUri.fsPath,
      globalStorageUri,
      logPath: logUri.fsPath,
      logUri,
      secrets: {
        delete: () => Promise.resolve(),
        get: () => Promise.resolve(undefined),
        onDidChange: Types.noneEvent,
        store: () => Promise.resolve(),
      },
      storagePath: storageUri.fsPath,
      storageUri,
      subscriptions: [] as { dispose(): any }[],
      workspaceState: createMemento(),
    }
  }

  #createExtension(description: ExtensionDescription): any {
    const host = this
    return {
      activate: async () => (await host.activate(description.id))?.exports,
      get exports() {
        return undefined
      },
      extensionKind: 2,
      extensionPath: description.path,
      extensionUri: Uri.file(description.path),
      id: description.id,
      get isActive() {
        return host.isActive(description.id)
      },
      packageJSON: description.packageJSON,
    }
  }

  getConfigurationValue(key: string): unknown {
    const merged = { ...this.#configurationDefaults, ...this.#settings }
    return getSectionValue(merged, key)
  }

  updateSettings(settings: Record<string, unknown>): void {
    Object.assign(this.#settings, settings)
    const keys = Object.keys(settings)
    this.#onDidChangeConfiguration.fire({
      affectsConfiguration: (section: string) =>
        keys.some((key) => key === section || key.startsWith(`${section}.`) || section.startsWith(`${key}.`)),
    })
  }

  #getConfiguration(section?: string): any {
    const host = this
    const getFullKey = (key: string) => (section ? `${section}.${key}` : key)
    const configuration: Record<string, any> = {
      get(key: string, defaultValue?: unknown) {
        const value = host.getConfigurationValue(getFullKey(key))
        return value === undefined ? defaultValue : value
      },
      has(key: string) {
        return host.getConfigurationValue(getFullKey(key)) !== undefined
      },
      inspect(key: string) {
        const fullKey = getFullKey(key)
        return {
          defaultValue: host.#configurationDefaults[fullKey],
          globalValue: host.#settings[fullKey],
          key: fullKey,
        }
      },
      update(key: string, value: unknown) {
        host.updateSettings({ [getFullKey(key)]: value })
        return Promise.resolve()
      },
    }
    const sectionValue = section ? this.getConfigurationValue(section) : undefined
    if (isObject(sectionValue)) {
      for (const [key, value] of Object.entries(sectionValue)) {
        if (!(key in configuration)) {
          configuration[key] = value
        }
      }
    }
    return configuration
  }

  match(selector: any, document: TextDocument): number {
    if (!selector) {
      return 0
    }
    if (Array.isArray(selector)) {
      return Math.max(0, ...selector.map((item) => this.match(item, document)))
    }
    if (typeof selector === 'string') {
      if (selector === '*') {
        return 5
      }
      return selector === document.languageId ? 10 : 0
    }
    if (selector.notebookType) {
      return 0
    }
    let score = 0
    if (selector.language) {
      if (selector.language !== document.languageId && selector.language !== '*') {
        return 0
      }
      score = selector.language === '*' ? 5 : 10
    }
    if (selector.scheme) {
      if (selector.scheme !== document.uri.scheme && selector.scheme !== '*') {
        return 0
      }
      score = Math.max(score, selector.scheme === '*' ? 5 : 10)
    }
    if (selector.pattern) {
      const pattern = typeof selector.pattern === 'string' ? selector.pattern : selector.pattern.pattern
      const base = typeof selector.pattern === 'string' ? '' : `${selector.pattern.base}/`
      const path = document.uri.fsPath
      const relative = base && path.startsWith(base) ? path.slice(base.length) : path
      if (!matchesGlob(pattern, relative)) {
        return 0
      }
      score = Math.max(score, 5)
    }
    return score
  }

  // Extensions such as the TypeScript extension register providers some time
  // after activation or after a document opens, so callers can wait for
  // matching providers. Once one is found, registrations must also have
  // stopped changing for `settleTime`, so that an early generic provider (for
  // example for `*`) does not hide a language provider that is registered a
  // moment later.
  async waitForProviders<T>(
    kind: string,
    document: TextDocument,
    timeout: number,
    settleTime = 250,
  ): Promise<ProviderRegistration<T>[]> {
    const deadline = Date.now() + timeout
    while (true) {
      const providers = this.getProviders<T>(kind, document)
      const now = Date.now()
      if (now >= deadline || (providers.length > 0 && now - this.#lastChangeTime >= settleTime)) {
        return providers
      }
      await new Promise((resolve) => setTimeout(resolve, 25))
    }
  }

  getProviders<T>(kind: string, document: TextDocument): ProviderRegistration<T>[] {
    return (this.providers.get(kind) || [])
      .map((registration) => ({ registration, score: this.match(registration.selector, document) }))
      .filter(({ score }) => score > 0)
      .sort((a, b) => b.score - a.score)
      .map(({ registration }) => registration)
  }

  #registerProvider(
    kind: string,
    extensionId: string,
    selector: any,
    provider: any,
    extra: readonly any[],
  ): Types.Disposable {
    let registrations = this.providers.get(kind)
    if (!registrations) {
      registrations = []
      this.providers.set(kind, registrations)
    }
    const registration = { extensionId, extra, provider, selector }
    registrations.push(registration)
    this.#lastChangeTime = Date.now()
    return new Disposable(() => {
      const index = registrations.indexOf(registration)
      if (index !== -1) {
        registrations.splice(index, 1)
      }
    })
  }

  get textEditors(): any[] {
    return [...this.documents.values()].map((document) => this.#createTextEditor(document))
  }

  #createTextEditor(document: TextDocument): any {
    const selection = new Types.Selection(0, 0, 0, 0)
    return {
      document,
      edit: () => Promise.resolve(true),
      hide() {},
      insertSnippet: () => Promise.resolve(true),
      options: { insertSpaces: true, tabSize: 2 },
      revealRange() {},
      selection,
      selections: [selection],
      setDecorations() {},
      show() {},
      viewColumn: 1,
      visibleRanges: [new Types.Range(0, 0, document.lineCount, 0)],
    }
  }

  get #tabGroups(): any {
    const group: any = { activeTab: undefined, isActive: true, tabs: [], viewColumn: 1 }
    const tabs = [...this.documents.values()].map((document) => ({
      group,
      input: new Types.TabInputText(document.uri),
      isActive: document === this.#activeDocument,
      isDirty: false,
      isPinned: false,
      isPreview: false,
      label: document.uri.path.slice(document.uri.path.lastIndexOf('/') + 1),
    }))
    group.tabs = tabs
    group.activeTab = tabs.find((tab) => tab.isActive)
    return [group]
  }

  openDocument(uri: string, languageId: string, text: string): TextDocument {
    const existing = this.documents.get(uri)
    if (existing) {
      if (existing.languageId !== languageId) {
        this.closeDocument(uri)
        return this.openDocument(uri, languageId, text)
      }
      this.updateDocument(uri, text)
      return existing
    }
    const document = new TextDocument(Uri.parse(uri), languageId, 1, text)
    this.documents.set(uri, document)
    this.#lastChangeTime = Date.now()
    this.#activeDocument = document
    this.#onDidOpenTextDocument.fire(document)
    this.#onDidChangeTabs.fire({ changed: [], closed: [], opened: this.#tabGroups[0].tabs })
    this.#onDidChangeVisibleTextEditors.fire(this.textEditors)
    this.#onDidChangeActiveTextEditor.fire(this.textEditors.find((editor) => editor.document === document))
    return document
  }

  updateDocument(uri: string, text: string): TextDocument | undefined {
    const document = this.documents.get(uri)
    if (!document || document.getText() === text) {
      return document
    }
    const oldText = document.getText()
    const fullRange = new Types.Range(document.positionAt(0), document.positionAt(oldText.length))
    document.setText(text, document.version + 1)
    this.#onDidChangeTextDocument.fire({
      contentChanges: [{ range: fullRange, rangeLength: oldText.length, rangeOffset: 0, text }],
      document,
      reason: undefined,
    })
    return document
  }

  closeDocument(uri: string): void {
    const document = this.documents.get(uri)
    if (!document) {
      return
    }
    this.documents.delete(uri)
    document.isClosed = true
    if (this.#activeDocument === document) {
      this.#activeDocument = undefined
    }
    this.#onDidCloseTextDocument.fire(document)
  }

  getDiagnostics(uri: string): Types.Diagnostic[] {
    const diagnostics: Types.Diagnostic[] = []
    for (const collection of this.diagnosticCollections) {
      diagnostics.push(...(collection.get(Uri.parse(uri)) || []))
    }
    return diagnostics
  }

  #createDiagnosticCollection(name = ''): any {
    const host = this
    const entries = new Map<string, { uri: Uri; diagnostics: Types.Diagnostic[] }>()
    const fire = (uris: Uri[]) => {
      host.onDidChangeDiagnostics.fire({ uris })
    }
    const collection = {
      clear() {
        const uris = [...entries.values()].map((entry) => entry.uri)
        entries.clear()
        fire(uris)
      },
      delete(uri: Uri) {
        entries.delete(uri.toString())
        fire([uri])
      },
      dispose() {
        collection.clear()
        host.diagnosticCollections.delete(collection)
      },
      forEach(callback: (uri: Uri, diagnostics: Types.Diagnostic[], collection: any) => any, thisArg?: any) {
        for (const { uri, diagnostics } of entries.values()) {
          callback.call(thisArg, uri, diagnostics, collection)
        }
      },
      get(uri: Uri) {
        return entries.get(uri.toString())?.diagnostics
      },
      has(uri: Uri) {
        return entries.has(uri.toString())
      },
      name,
      set(uriOrEntries: Uri | [Uri, Types.Diagnostic[] | undefined][], diagnostics?: Types.Diagnostic[]) {
        const pairs: [Uri, Types.Diagnostic[] | undefined][] = Array.isArray(uriOrEntries)
          ? uriOrEntries
          : [[uriOrEntries, diagnostics]]
        for (const [uri, items] of pairs) {
          if (items) {
            entries.set(uri.toString(), { diagnostics: [...items], uri })
          } else {
            entries.delete(uri.toString())
          }
        }
        fire(pairs.map(([uri]) => uri))
      },
      *[Symbol.iterator]() {
        for (const { uri, diagnostics } of entries.values()) {
          yield [uri, diagnostics]
        }
      },
    }
    this.diagnosticCollections.add(collection)
    return collection
  }

  async executeCommand(id: string, ...args: any[]): Promise<any> {
    const command = this.commands.get(id)
    if (command) {
      return command(...args)
    }
    // Commands that VS Code generates for contributed views and view containers.
    const containerPrefix = 'workbench.view.extension.'
    if (id.startsWith(containerPrefix)) {
      const containerId = id.slice(containerPrefix.length)
      if (this.getContributedViews().some((view) => view.containerId === containerId)) {
        await this.showViewContainer(containerId)
        return undefined
      }
    }
    if (id.endsWith('.focus') || id.endsWith('.open')) {
      const viewId = id.slice(0, id.lastIndexOf('.'))
      if (this.getContributedViews().some((view) => view.id === viewId && view.type === 'webview')) {
        await this.showWebviewView(viewId)
        return undefined
      }
    }
    switch (id) {
      case 'vscode.executeDocumentSymbolProvider':
        return this.#executeDocumentSymbolProvider(args[0])
      // Codex asks a companion extension for microphone access; the host has none.
      case '_codex.microphone.available':
        return false
      case 'setContext':
      case 'vscode.open':
      case 'workbench.action.reloadWindow':
        return undefined
      default:
        this.#onMissing(`commands.executeCommand(${id})`)
        return undefined
    }
  }

  // Like VS Code, returns the symbols of all matching providers for an open
  // document. Emmet uses it in JavaScript and TypeScript files so that it does
  // not offer abbreviations that are names of symbols.
  async #executeDocumentSymbolProvider(uri: unknown): Promise<any[]> {
    const document = this.documents.get(String(uri))
    if (!document) {
      return []
    }
    const source = new CancellationTokenSource()
    const results = await Promise.all(
      this.getProviders<any>('DocumentSymbolProvider', document).map(async ({ provider }) => {
        try {
          return (await provider.provideDocumentSymbols(document, source.token)) || []
        } catch {
          return []
        }
      }),
    )
    return results.flat()
  }

  #createApi(): any {
    const host = this
    const onMissing = this.#onMissing
    const extensionIdForRegistration = () => 'unknown'

    const languages = {
      createDiagnosticCollection: (name?: string) => host.#createDiagnosticCollection(name),
      getDiagnostics(uri?: Uri) {
        if (uri) {
          return host.getDiagnostics(uri.toString())
        }
        const all = new Map<string, [Uri, Types.Diagnostic[]]>()
        for (const collection of host.diagnosticCollections) {
          collection.forEach((itemUri: Uri, diagnostics: Types.Diagnostic[]) => {
            const key = itemUri.toString()
            const existing = all.get(key)
            if (existing) {
              existing[1].push(...diagnostics)
            } else {
              all.set(key, [itemUri, [...diagnostics]])
            }
          })
        }
        return [...all.values()]
      },
      getLanguages: () => Promise.resolve([...host.#languageIds]),
      match: (selector: any, document: TextDocument) => host.match(selector, document),
      onDidChangeDiagnostics: host.onDidChangeDiagnostics.event,
      registerCompletionItemProvider: (selector: any, provider: any, ...triggerCharacters: string[]) =>
        host.#registerProvider('completion', extensionIdForRegistration(), selector, provider, triggerCharacters),
      createLanguageStatusItem: (id: string) => ({
        accessibilityInformation: undefined,
        busy: false,
        command: undefined,
        detail: '',
        dispose() {},
        id,
        name: id,
        selector: undefined,
        severity: 0,
        text: '',
      }),
      setLanguageConfiguration: () => new Disposable(() => {}),
      setTextDocumentLanguage: async (document: TextDocument, languageId: string) => {
        const text = document.getText()
        host.closeDocument(document.uri.toString())
        return host.openDocument(document.uri.toString(), languageId, text)
      },
    }
    const providerKinds = [
      'CallHierarchyProvider',
      'CodeActionsProvider',
      'CodeLensProvider',
      'ColorProvider',
      'DeclarationProvider',
      'DefinitionProvider',
      'DocumentDropEditProvider',
      'DocumentFormattingEditProvider',
      'DocumentHighlightProvider',
      'DocumentLinkProvider',
      'DocumentPasteEditProvider',
      'DocumentRangeFormattingEditProvider',
      'DocumentRangeSemanticTokensProvider',
      'DocumentSemanticTokensProvider',
      'DocumentSymbolProvider',
      'EvaluatableExpressionProvider',
      'FoldingRangeProvider',
      'HoverProvider',
      'ImplementationProvider',
      'InlayHintsProvider',
      'InlineCompletionItemProvider',
      'InlineValuesProvider',
      'LinkedEditingRangeProvider',
      'MultiDocumentHighlightProvider',
      'OnTypeFormattingEditProvider',
      'ReferenceProvider',
      'RenameProvider',
      'SelectionRangeProvider',
      'SignatureHelpProvider',
      'TypeDefinitionProvider',
      'TypeHierarchyProvider',
      'WorkspaceSymbolProvider',
    ]
    for (const kind of providerKinds) {
      ;(languages as any)[`register${kind}`] = (selector: any, provider: any, ...extra: any[]) =>
        host.#registerProvider(kind, extensionIdForRegistration(), selector, provider, extra)
    }

    const workspaceFolder = this.#options.workspaceFolder
    const workspaceFolders = workspaceFolder
      ? [
          {
            index: 0,
            name: workspaceFolder.slice(workspaceFolder.lastIndexOf('/') + 1),
            uri: Uri.file(workspaceFolder),
          },
        ]
      : undefined

    const workspace = {
      applyEdit: () => Promise.resolve(false),
      asRelativePath(pathOrUri: string | Uri, includeWorkspaceFolder?: boolean) {
        const path = typeof pathOrUri === 'string' ? pathOrUri : pathOrUri.fsPath
        const folder = workspaceFolders?.[0]
        if (!folder || (path !== folder.uri.fsPath && !path.startsWith(folder.uri.fsPath + sep))) {
          return path
        }
        const relativePath = relative(folder.uri.fsPath, path)
        return includeWorkspaceFolder && workspaceFolders.length > 1 ? `${folder.name}/${relativePath}` : relativePath
      },
      createFileSystemWatcher: () => ({
        dispose() {},
        ignoreChangeEvents: false,
        ignoreCreateEvents: false,
        ignoreDeleteEvents: false,
        onDidChange: Types.noneEvent,
        onDidCreate: Types.noneEvent,
        onDidDelete: Types.noneEvent,
      }),
      findFiles: () => Promise.resolve([]),
      fs: createFileSystem(),
      getConfiguration: (section?: string) => host.#getConfiguration(section),
      getWorkspaceFolder: (uri: Uri) =>
        workspaceFolders?.find((folder) => uri.toString().startsWith(folder.uri.toString())),
      isTrusted: true,
      get name() {
        return workspaceFolders?.[0]?.name
      },
      notebookDocuments: [],
      onDidChangeConfiguration: host.#onDidChangeConfiguration.event,
      onDidChangeNotebookDocument: Types.noneEvent,
      onDidChangeTextDocument: host.#onDidChangeTextDocument.event,
      onDidChangeWorkspaceFolders: Types.noneEvent,
      onDidCloseNotebookDocument: Types.noneEvent,
      onDidCloseTextDocument: host.#onDidCloseTextDocument.event,
      onDidCreateFiles: Types.noneEvent,
      onDidDeleteFiles: Types.noneEvent,
      onDidGrantWorkspaceTrust: Types.noneEvent,
      onDidOpenNotebookDocument: Types.noneEvent,
      onDidOpenTextDocument: host.#onDidOpenTextDocument.event,
      onDidRenameFiles: Types.noneEvent,
      onDidSaveNotebookDocument: Types.noneEvent,
      onDidSaveTextDocument: host.#onDidSaveTextDocument.event,
      onWillCreateFiles: Types.noneEvent,
      onWillDeleteFiles: Types.noneEvent,
      onWillRenameFiles: Types.noneEvent,
      onWillSaveTextDocument: Types.noneEvent,
      async openTextDocument(uriOrOptions?: any) {
        if (
          uriOrOptions &&
          (typeof uriOrOptions === 'string' || uriOrOptions instanceof Types.Uri || 'scheme' in uriOrOptions)
        ) {
          const uri = typeof uriOrOptions === 'string' ? Uri.file(uriOrOptions) : uriOrOptions
          const existing = host.documents.get(uri.toString())
          if (existing) {
            return existing
          }
          const text = await fs.readFile(uri.fsPath, 'utf8')
          return host.openDocument(uri.toString(), host.getLanguageIdForPath(uri.path), text)
        }
        const uri = `untitled:Untitled-${host.documents.size + 1}`
        return host.openDocument(uri, uriOrOptions?.language || 'plaintext', uriOrOptions?.content || '')
      },
      registerFileSystemProvider: () => new Disposable(() => {}),
      registerNotebookSerializer: () => new Disposable(() => {}),
      registerTaskProvider: () => new Disposable(() => {}),
      registerTextDocumentContentProvider: () => new Disposable(() => {}),
      get rootPath() {
        return workspaceFolders?.[0]?.uri.fsPath
      },
      get textDocuments() {
        return [...host.documents.values()]
      },
      workspaceFile: undefined,
      workspaceFolders,
    }

    const window = {
      get activeTextEditor() {
        return host.#activeDocument ? host.#createTextEditor(host.#activeDocument) : undefined
      },
      get activeColorTheme() {
        return { kind: host.webviews.theme.kind }
      },
      createOutputChannel: (name: string) => createLogOutputChannel(name, (message) => host.log(message)),
      createStatusBarItem: () => ({
        dispose() {},
        hide() {},
        show() {},
      }),
      createTextEditorDecorationType: () => ({ dispose() {}, key: 'decoration' }),
      createWebviewPanel: (viewType: string, title: string, showOptions?: any, options?: any) => {
        const description = host.getCallingExtension()
        const panel = host.webviews.createPanel({
          // Without the caller, every extension directory is a resource root.
          extensionPath: description?.path || host.#options.extensionsPath,
          options,
          showOptions,
          title,
          viewType,
        })
        host.log(`[webviews] created panel ${viewType} (${description?.id || 'unknown extension'})`)
        return createWebviewPanelApi(host.webviews, panel)
      },
      // There are no terminals (Claude Code and Codex watch them).
      activeTerminal: undefined,
      onDidChangeActiveTerminal: Types.noneEvent,
      onDidCloseTerminal: Types.noneEvent,
      onDidEndTerminalShellExecution: Types.noneEvent,
      onDidOpenTerminal: Types.noneEvent,
      onDidStartTerminalShellExecution: Types.noneEvent,
      terminals: [],
      onDidChangeActiveColorTheme: host.#onDidChangeActiveColorTheme.event,
      onDidChangeActiveTextEditor: host.#onDidChangeActiveTextEditor.event,
      onDidChangeTextEditorSelection: Types.noneEvent,
      onDidChangeTextEditorVisibleRanges: Types.noneEvent,
      onDidChangeVisibleTextEditors: host.#onDidChangeVisibleTextEditors.event,
      onDidChangeWindowState: Types.noneEvent,
      // Custom editors (Codex's conversation editor) are not shown yet.
      registerCustomEditorProvider: () => new Disposable(() => {}),
      // Lvce Editor does not forward `lvce://<extension id>` uris to extensions.
      registerUriHandler: () => new Disposable(() => {}),
      // Panels are not restored after a restart, so serializers are never called.
      registerWebviewPanelSerializer: () => new Disposable(() => {}),
      registerWebviewViewProvider: (viewId: string, provider: any, options?: any) => {
        const registration = { extensionPath: host.getCallingExtension()?.path, options, provider }
        host.webviewViewProviders.set(viewId, registration)
        host.#onDidRegisterWebviewViewProvider.fire(viewId)
        return new Disposable(() => {
          if (host.webviewViewProviders.get(viewId) === registration) {
            host.webviewViewProviders.delete(viewId)
          }
        })
      },
      showErrorMessage: (message: string) => {
        host.log(`[window] error: ${message}`)
        return Promise.resolve(undefined)
      },
      showInformationMessage: (message: string) => {
        host.log(`[window] info: ${message}`)
        return Promise.resolve(undefined)
      },
      showWarningMessage: (message: string) => {
        host.log(`[window] warning: ${message}`)
        return Promise.resolve(undefined)
      },
      state: { active: true, focused: true },
      tabGroups: {
        get activeTabGroup() {
          return host.#tabGroups[0]
        },
        get all() {
          return host.#tabGroups
        },
        close: () => Promise.resolve(true),
        onDidChangeTabGroups: Types.noneEvent,
        onDidChangeTabs: host.#onDidChangeTabs.event,
      },
      get visibleTextEditors() {
        return host.textEditors
      },
      withProgress: (_options: unknown, task: (progress: any, token: any) => any) => {
        const source = new CancellationTokenSource()
        return Promise.resolve(task({ report() {} }, source.token))
      },
    }

    const commands = {
      executeCommand: (id: string, ...args: any[]) => host.executeCommand(id, ...args),
      getCommands: () => Promise.resolve([...host.commands.keys()]),
      registerCommand: (id: string, callback: (...args: any[]) => any, thisArg?: any) => {
        host.commands.set(id, thisArg ? callback.bind(thisArg) : callback)
        return new Disposable(() => {
          host.commands.delete(id)
        })
      },
      registerTextEditorCommand: (id: string, callback: (...args: any[]) => any, thisArg?: any) => {
        host.commands.set(id, (...args: any[]) => {
          const editor = window.activeTextEditor
          return callback.call(thisArg, editor, { delete() {}, insert() {}, replace() {} }, ...args)
        })
        return new Disposable(() => {
          host.commands.delete(id)
        })
      },
    }

    const env = {
      appHost: 'desktop',
      appName: 'Lvce Editor',
      appRoot: process.cwd(),
      clipboard: { readText: () => Promise.resolve(''), writeText: () => Promise.resolve() },
      createTelemetryLogger: (sender: any) => ({
        dispose() {
          sender?.flush?.()
        },
        isErrorsEnabled: false,
        isUsageEnabled: false,
        logError() {},
        logUsage() {},
        onDidChangeEnableStates: Types.noneEvent,
      }),
      isNewAppInstall: false,
      isTelemetryEnabled: false,
      language: 'en',
      logLevel: 2,
      machineId: 'lvce-vscode-extension-host',
      onDidChangeLogLevel: Types.noneEvent,
      onDidChangeShell: Types.noneEvent,
      onDidChangeTelemetryEnabled: Types.noneEvent,
      openExternal: () => Promise.resolve(false),
      remoteName: undefined,
      sessionId: `lvce-${process.pid}`,
      shell: process.env.SHELL || '',
      uiKind: 1,
      uriScheme: 'lvce',
      asExternalUri: (uri: Uri) => Promise.resolve(uri),
    }

    const extensions = {
      get all() {
        return host.descriptions.map((description) => host.#createExtension(description))
      },
      get allAcrossExtensionHosts() {
        return host.descriptions.map((description) => host.#createExtension(description))
      },
      getExtension: (id: string) => {
        const description = host.descriptions.find((candidate) => candidate.id.toLowerCase() === id.toLowerCase())
        return description ? host.#createExtension(description) : undefined
      },
      onDidChange: Types.noneEvent,
    }

    const l10n = {
      bundle: undefined,
      t(message: string | { message: string; args?: any }, ...args: any[]) {
        const text = typeof message === 'string' ? message : message.message
        const values = typeof message === 'string' ? args : message.args || []
        const named = values.length === 1 && isObject(values[0]) ? values[0] : undefined
        return text.replaceAll(/\{(\w+)\}/g, (match, key) => {
          const value = named ? named[key] : values[Number(key)]
          return value === undefined ? match : String(value)
        })
      },
      uri: undefined,
    }

    const api = {
      ...Types,
      authentication: withFallback(
        'authentication',
        { getSession: () => Promise.resolve(undefined), onDidChangeSessions: Types.noneEvent },
        onMissing,
      ),
      chat: withFallback(
        'chat',
        {
          registerChatSessionItemProvider: () => new Disposable(() => {}),
          registerMappedEditsProvider: () => new Disposable(() => {}),
        },
        onMissing,
      ),
      commands: withFallback('commands', commands, onMissing),
      comments: withFallback('comments', {}, onMissing),
      debug: withFallback('debug', { activeDebugSession: undefined, breakpoints: [] }, onMissing),
      env: withFallback('env', env, onMissing),
      extensions: withFallback('extensions', extensions, onMissing),
      l10n: withFallback('l10n', l10n, onMissing),
      languages: withFallback('languages', languages, onMissing),
      // Codex's proposed `languageModelProxy` API: no proxy, as in VS Code without Copilot.
      lm: withFallback(
        'lm',
        { isModelProxyAvailable: false, onDidChangeModelProxyAvailability: Types.noneEvent },
        onMissing,
      ),
      notebooks: withFallback('notebooks', {}, onMissing),
      scm: withFallback('scm', {}, onMissing),
      tasks: withFallback(
        'tasks',
        {
          fetchTasks: () => Promise.resolve([]),
          registerTaskProvider: () => new Disposable(() => {}),
          taskExecutions: [],
        },
        onMissing,
      ),
      tests: withFallback('tests', {}, onMissing),
      version: '1.95.3',
      window: withFallback('window', window, onMissing),
      workspace: withFallback('workspace', workspace, onMissing),
    }
    return withFallback('vscode', api, onMissing)
  }

  getLanguageIdForPath(path: string): string {
    const lowerPath = path.toLowerCase()
    for (const { packageJSON } of this.descriptions) {
      for (const language of packageJSON.contributes?.languages || []) {
        if ((language.extensions || []).some((extension: string) => lowerPath.endsWith(extension.toLowerCase()))) {
          return language.id
        }
      }
    }
    return 'plaintext'
  }
}

let current: ExtensionHost | undefined
let isHookInstalled = false

// Resolves `require('vscode')` from extension code to the current host's API.
export const installVscodeModule = (host: ExtensionHost): void => {
  current = host
  if (isHookInstalled) {
    return
  }
  isHookInstalled = true
  // Records processes that extensions start, so that the host can end them.
  // After disposal, language clients that were not stopped would restart
  // their servers, so starting processes fails instead.
  for (const name of ['fork', 'spawn'] as const) {
    const original = childProcess[name] as (...args: any[]) => ChildProcess
    ;(childProcess as any)[name] = function (...args: any[]) {
      const host = current
      if (host?.isDisposed) {
        throw new Error(`Cannot ${name} a process: the VS Code extension host is disposed`)
      }
      const child = original.apply(this, args)
      if (host) {
        host.childProcesses.add(child)
        child.once('exit', () => host.childProcesses.delete(child))
      }
      return child
    }
  }
  const moduleWithLoad = Module as unknown as { _load: (request: string, ...args: any[]) => any }
  const originalLoad = moduleWithLoad._load
  moduleWithLoad._load = function (request: string, ...args: any[]) {
    if (request === 'vscode') {
      if (!current) {
        throw new Error('No vscode extension host is active')
      }
      return current.vscode
    }
    return originalLoad.call(this, request, ...args)
  }
}
