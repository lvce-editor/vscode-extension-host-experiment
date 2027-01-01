// VS Code webview panels for the experimental host.
//
// VS Code renders a webview as a double iframe: an outer "host" frame that
// owns the messaging, and an inner frame with the extension's HTML. Lvce Editor
// renders webviews that extensions declare statically (`webViews` in
// extension.json) and opens one when a file matching its selector is opened.
// The bridge declares one such webview for files ending in `.vscode-webview`:
//
//   Lvce Editor main area
//     └─ outer frame (lvce-oss-webview://vscode-extension-host.webview)   src/webview/webviewHost.ts
//          └─ inner frame (http://<panel token>.localhost:<port>/)          served below
//
// For each panel, this module writes a small `<title>.vscode-webview` file that
// contains the panel's url and asks the bridge to open it. The bridge's webview
// worker reads the file and passes the url to the outer frame. The outer frame
// loads the panel's HTML into the inner frame and relays messages between the
// inner frame (postMessage over a MessagePort) and this server (server-sent
// events and POST requests).
//
// The server listens on 127.0.0.1 only. Like in VS Code, each panel has its own
// origin: a random subdomain of localhost, which Chromium resolves to the
// loopback address. A panel's frame therefore cannot access the frames of other
// panels, and requests are only answered for the exact host of a panel. The
// server serves `asWebviewUri` resources only from the panel's
// `localResourceRoots`.
import { randomBytes } from 'node:crypto'
import { createReadStream, mkdirSync, writeFileSync } from 'node:fs'
import { mkdtemp, realpath, rm, stat } from 'node:fs/promises'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { extname, join, sep } from 'node:path'
import * as Types from './VscodeTypes.ts'
import { getIconUrl, parseIconPath, type WebviewIcon } from './WebviewIcons.ts'
import { parseMessage, stringifyMessage } from './WebviewMessages.ts'
import {
  defaultStyles,
  defaultStylesPath,
  defaultTheme,
  getCanvasScript,
  getDefaultStyleScript,
  getThemeScript,
  type WebviewTheme,
} from './WebviewTheme.ts'

const { EventEmitter, Uri } = Types

export const webviewFileExtension = '.vscode-webview'

export type WindowEvent =
  // `title` is the panel title. The uri names the generated `<title>.vscode-webview` file,
  // so the editor needs the title to label the tab.
  | { readonly type: 'open'; readonly title: string; readonly uri: string; readonly icon?: string }
  // The icon of an open tab changed. An empty icon restores Lvce Editor's file icon.
  | { readonly type: 'icon'; readonly uri: string; readonly icon: string }
  | { readonly type: 'close'; readonly uri: string }
  // The bridge answers with `setTheme`.
  | { readonly type: 'theme' }

export interface WebviewsOptions {
  readonly log?: (message: string) => void
  // Workspace folders are local resource roots by default, as in VS Code.
  readonly getWorkspaceFolders?: () => readonly string[]
}

interface CreatePanelOptions {
  // Webview views (`registerWebviewViewProvider`) use the same frames and server as panels.
  readonly kind?: 'panel' | 'view'
  readonly extensionPath: string
  readonly viewType: string
  readonly title: string
  readonly showOptions?: number | { readonly viewColumn?: number; readonly preserveFocus?: boolean }
  readonly options?: any
  readonly icon?: WebviewIcon
}

interface EventClient {
  readonly response: ServerResponse
}

const contentTypes: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.gif': 'image/gif',
  '.htm': 'text/html; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.otf': 'font/otf',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
  '.webm': 'video/webm',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
}

export const getContentType = (path: string): string => {
  return contentTypes[extname(path).toLowerCase()] || 'application/octet-stream'
}

// The webview's own CSP usually allows scripts by nonce only. The injected
// `acquireVsCodeApi` script reuses the first nonce of the document, like a
// script that the extension added itself.
export const getNonce = (html: string): string | undefined => {
  return /'nonce-([A-Za-z0-9+/=_-]+)'/.exec(html)?.[1]
}

const escapeAttribute = (value: string): string => {
  return value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')
}

// Inserts the `acquireVsCodeApi` script before any script of the extension.
export const injectApiScript = (html: string, scriptUrl: string): string => {
  const nonce = getNonce(html)
  const nonceAttribute = nonce ? ` nonce="${escapeAttribute(nonce)}"` : ''
  const script = `<script src="${escapeAttribute(scriptUrl)}"${nonceAttribute}></script>`
  const head = /<head(\s[^>]*)?>/i.exec(html)
  if (head) {
    const index = head.index + head[0].length
    return html.slice(0, index) + script + html.slice(index)
  }
  const htmlTag = /<html(\s[^>]*)?>/i.exec(html)
  if (htmlTag) {
    const index = htmlTag.index + htmlTag[0].length
    return `${html.slice(0, index)}<head>${script}</head>${html.slice(index)}`
  }
  return script + html
}

// Runs in the inner frame before the extension's scripts. Messages travel over
// a MessagePort that the outer frame transfers after the frame has loaded, so
// the port message is hidden from the extension's own message listeners.
export const getApiScript = (state: unknown, theme: WebviewTheme = defaultTheme): string => {
  return `(() => {
  ${getThemeScript(theme)}
  ${getDefaultStyleScript()}
  ${getCanvasScript(theme)}
  let state = ${JSON.stringify(state ?? null).replaceAll('<', '\\u003c')}
  let port
  const pending = []
  const send = (message) => {
    if (port) {
      port.postMessage(message)
    } else {
      pending.push(message)
    }
  }
  window.addEventListener(
    'message',
    (event) => {
      if (event.source !== window.parent || !event.data || event.data.type !== 'lvce-vscode-webview-port') {
        return
      }
      event.stopImmediatePropagation()
      port = event.ports[0]
      port.onmessage = (portEvent) => {
        window.dispatchEvent(new MessageEvent('message', { data: portEvent.data, origin: window.origin }))
      }
      for (const message of pending.splice(0)) {
        port.postMessage(message)
      }
    },
    true,
  )
  const api = Object.freeze({
    getState: () => state,
    postMessage: (message) => {
      send({ type: 'message', data: message })
      return true
    },
    setState: (newState) => {
      state = newState
      send({ type: 'setState', state: newState })
      return newState
    },
  })
  let acquired = false
  globalThis.acquireVsCodeApi = () => {
    if (acquired) {
      throw new Error('An instance of the VS Code API has already been acquired')
    }
    acquired = true
    return api
  }
})()
`
}

const isInside = (path: string, root: string): boolean => {
  return path === root || path.startsWith(root.endsWith(sep) ? root : root + sep)
}

// Characters that file names may not contain on common file systems.
const toFileName = (title: string): string => {
  const name = title.replaceAll(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim()
  return (name || 'Webview').slice(0, 100)
}

const readBody = async (request: IncomingMessage, limit = 64 * 1024 * 1024): Promise<string> => {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of request) {
    size += chunk.length
    if (size > limit) {
      throw new Error('Request body too large')
    }
    chunks.push(chunk)
  }
  return Buffer.concat(chunks).toString('utf8')
}

const corsHeaders = {
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Origin': '*',
}

export class WebviewPanelState {
  readonly id: number
  readonly kind: 'panel' | 'view'
  // Random subdomain of localhost, the panel's origin.
  readonly token = randomBytes(16).toString('hex')
  readonly viewType: string
  readonly extensionPath: string
  readonly uri: string
  readonly filePath: string
  html = ''
  htmlVersion = 0
  title: string
  icon: WebviewIcon | undefined
  // The url of `icon` in the current color theme, or an empty string.
  iconUrl = ''
  options: any
  panelOptions: any
  state: unknown = undefined
  viewColumn: number
  active = true
  visible = true
  isDisposed = false
  readonly pendingMessages: unknown[] = []
  readonly clients = new Set<EventClient>()
  readonly onDidReceiveMessage = new EventEmitter<any>()
  readonly onDidDispose = new EventEmitter<void>()
  readonly onDidChangeViewState = new EventEmitter<any>()
  readonly onDidChangeVisibility = new EventEmitter<void>()
  panel: any

  constructor(id: number, options: CreatePanelOptions, filePath: string) {
    this.id = id
    this.kind = options.kind || 'panel'
    this.viewType = options.viewType
    this.extensionPath = options.extensionPath
    this.title = options.title
    this.options = { ...options.options }
    this.panelOptions = {
      enableFindWidget: Boolean(options.options?.enableFindWidget),
      retainContextWhenHidden: Boolean(options.options?.retainContextWhenHidden),
    }
    const { showOptions } = options
    this.viewColumn = (typeof showOptions === 'number' ? showOptions : showOptions?.viewColumn) || 1
    if (this.viewColumn < 1) {
      // ViewColumn.Active (-1) and ViewColumn.Beside (-2): Lvce opens it in the active group.
      this.viewColumn = 1
    }
    this.filePath = filePath
    this.uri = filePath
  }
}

export class Webviews {
  readonly #options: WebviewsOptions
  readonly #panels = new Map<number, WebviewPanelState>()
  readonly #events: WindowEvent[] = []
  readonly #waiters: ((events: WindowEvent[]) => void)[] = []
  #flushTimer: NodeJS.Immediate | undefined
  #server: Server | undefined
  #port = 0
  #directory = ''
  #nextId = 1
  #listening: Promise<void> | undefined
  #theme: WebviewTheme = defaultTheme
  #themeRequest: { readonly promise: Promise<void>; readonly resolve: () => void } | undefined

  constructor(options: WebviewsOptions = {}) {
    this.#options = options
  }

  get theme(): WebviewTheme {
    return this.#theme
  }

  setTheme(theme: WebviewTheme): void {
    this.#theme = theme
    this.#themeRequest?.resolve()
    for (const panel of this.#panels.values()) {
      this.#updateIcon(panel)
    }
  }

  // Lvce Editor does not tell extensions when the color theme changes, so the
  // bridge is asked for it each time a webview is about to load. While the
  // bridge is not waiting for events, it is opening a webview and has just sent
  // the theme. A webview still loads (with the last theme) without an answer.
  async #refreshTheme(timeout = 1000): Promise<void> {
    if (!this.#themeRequest) {
      if (this.#waiters.length === 0) {
        return
      }
      const { promise, resolve } = Promise.withResolvers<void>()
      const timer = setTimeout(resolve, timeout)
      this.#themeRequest = { promise, resolve }
      void promise.then(() => {
        clearTimeout(timer)
        this.#themeRequest = undefined
      })
      this.#emit({ type: 'theme' })
    }
    await this.#themeRequest.promise
  }

  // The panel's origin, also its `webview.cspSource`.
  getOrigin(panel: WebviewPanelState): string {
    return `http://${this.#getHost(panel)}`
  }

  #getHost(panel: WebviewPanelState): string {
    if (!this.#port) {
      throw new Error('The webview server is not listening yet')
    }
    return `${panel.token}.localhost:${this.#port}`
  }

  get panels(): readonly WebviewPanelState[] {
    return [...this.#panels.values()]
  }

  listen(): Promise<void> {
    this.#listening ||= this.#listen()
    return this.#listening
  }

  async #listen(): Promise<void> {
    this.#directory = await mkdtemp(join(tmpdir(), 'lvce-vscode-webviews-'))
    const server = createServer((request, response) => {
      this.#handleRequest(request, response).catch((error) => {
        this.#options.log?.(`[webviews] request failed: ${error}`)
        if (!response.headersSent) {
          response.writeHead(500, corsHeaders)
        }
        response.end()
      })
    })
    this.#server = server
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject)
      server.listen(0, '127.0.0.1', () => {
        server.off('error', reject)
        resolve()
      })
    })
    this.#port = (server.address() as AddressInfo).port
  }

  getPanelUrl(panel: WebviewPanelState): string {
    return `${this.getOrigin(panel)}/`
  }

  // The uri that `asWebviewUri` returns for a local file.
  asWebviewUri(panel: WebviewPanelState, uri: Types.Uri): Types.Uri {
    if (uri.scheme !== 'file') {
      return uri
    }
    const path = uri.path
      .split('/')
      .map((segment) => encodeURIComponent(segment))
      .join('/')
    return Uri.parse(`${this.getPanelUrl(panel)}file${path}`)
  }

  // Resolves with the next window events, or with none after `timeout`, so
  // that the bridge's request never stays open for long.
  waitForWindowEvents(timeout = 30_000): Promise<WindowEvent[]> {
    if (this.#events.length > 0) {
      return Promise.resolve(this.#events.splice(0))
    }
    return new Promise((resolve) => {
      const waiter = (events: WindowEvent[]) => {
        clearTimeout(timer)
        resolve(events)
      }
      const timer = setTimeout(() => {
        const index = this.#waiters.indexOf(waiter)
        if (index !== -1) {
          this.#waiters.splice(index, 1)
        }
        resolve([])
      }, timeout)
      timer.unref()
      this.#waiters.push(waiter)
    })
  }

  #emit(event: WindowEvent): void {
    this.#events.push(event)
    // Extensions set `iconPath` right after they create a panel, so the event
    // waits for them. The tab then opens with its icon.
    this.#flushTimer ||= setImmediate(() => {
      this.#flushTimer = undefined
      if (this.#events.length === 0 || this.#waiters.length === 0) {
        return
      }
      const events = this.#events.splice(0)
      for (const waiter of this.#waiters.splice(0)) {
        waiter(events)
      }
    })
  }

  #emitOpen(panel: WebviewPanelState): void {
    this.#emit({ title: panel.title, type: 'open', uri: panel.uri, ...(panel.iconUrl && { icon: panel.iconUrl }) })
  }

  setIcon(panel: WebviewPanelState, icon: WebviewIcon | undefined): void {
    panel.icon = icon
    this.#updateIcon(panel)
  }

  #getIconUrl(panel: WebviewPanelState): string {
    try {
      return panel.icon ? getIconUrl(panel.icon, this.#theme) : ''
    } catch (error) {
      this.#options.log?.(`[webviews] cannot use the icon of ${panel.viewType}: ${error}`)
      return ''
    }
  }

  #updateIcon(panel: WebviewPanelState): void {
    const icon = this.#getIconUrl(panel)
    if (panel.isDisposed || panel.iconUrl === icon) {
      return
    }
    panel.iconUrl = icon
    const { uri } = panel
    const index = this.#events.findIndex((event) => event.type === 'open' && event.uri === uri)
    if (index === -1) {
      this.#emit({ icon, type: 'icon', uri })
    } else {
      this.#events[index] = { title: panel.title, type: 'open', uri, ...(icon && { icon }) }
    }
  }

  #send(panel: WebviewPanelState, event: unknown): void {
    const data = `data: ${stringifyMessage(event)}\n\n`
    for (const client of panel.clients) {
      client.response.write(data)
    }
  }

  postMessage(panel: WebviewPanelState, message: unknown): boolean {
    if (panel.isDisposed) {
      return false
    }
    if (panel.clients.size === 0) {
      // Delivered when the webview connects, like VS Code queues messages until the webview is ready.
      panel.pendingMessages.push(message)
      return true
    }
    this.#send(panel, { data: message, type: 'message' })
    return true
  }

  setHtml(panel: WebviewPanelState, html: string): void {
    panel.html = html
    panel.htmlVersion++
    this.#send(panel, { type: 'html', version: panel.htmlVersion })
  }

  reveal(panel: WebviewPanelState): void {
    if (!panel.isDisposed) {
      this.#emitOpen(panel)
    }
  }

  // Synchronous, like `window.createWebviewPanel`. Requires `listen()` to have finished.
  createPanel(options: CreatePanelOptions): WebviewPanelState {
    if (!this.#port) {
      throw new Error('The webview server is not listening yet')
    }
    const id = this.#nextId++
    const directory = join(this.#directory, String(id))
    mkdirSync(directory, { recursive: true })
    const filePath = join(directory, `${toFileName(options.title)}${webviewFileExtension}`)
    const panel = new WebviewPanelState(id, options, filePath)
    const content = { title: options.title, url: this.getPanelUrl(panel), viewType: options.viewType }
    writeFileSync(filePath, JSON.stringify(content), { mode: 0o600 })
    this.#panels.set(id, panel)
    panel.icon = options.icon
    panel.iconUrl = this.#getIconUrl(panel)
    this.#emitOpen(panel)
    return panel
  }

  disposePanel(panel: WebviewPanelState): void {
    if (panel.isDisposed) {
      return
    }
    panel.isDisposed = true
    panel.visible = false
    panel.active = false
    this.#panels.delete(panel.id)
    for (const client of panel.clients) {
      client.response.end()
    }
    panel.clients.clear()
    this.#emit({ type: 'close', uri: panel.uri })
    panel.onDidDispose.fire()
    panel.onDidDispose.dispose()
    panel.onDidReceiveMessage.dispose()
    panel.onDidChangeViewState.dispose()
    panel.onDidChangeVisibility.dispose()
    void rm(join(this.#directory, String(panel.id)), { force: true, recursive: true })
  }

  #setVisible(panel: WebviewPanelState, visible: boolean): void {
    if (panel.isDisposed || panel.visible === visible) {
      return
    }
    panel.visible = visible
    panel.active = visible
    if (panel.kind === 'view') {
      panel.onDidChangeVisibility.fire()
    } else {
      panel.onDidChangeViewState.fire({ webviewPanel: panel.panel })
    }
  }

  #getLocalResourceRoots(panel: WebviewPanelState): string[] {
    const roots: any[] | undefined = panel.options.localResourceRoots
    if (roots) {
      return roots.filter((root) => root?.scheme === 'file').map((root) => root.fsPath)
    }
    return [panel.extensionPath, ...(this.#options.getWorkspaceFolders?.() || [])]
  }

  async #serveResource(panel: WebviewPanelState, encodedPath: string, response: ServerResponse): Promise<void> {
    let path: string
    try {
      path = decodeURIComponent(encodedPath)
    } catch {
      response.writeHead(400, corsHeaders).end()
      return
    }
    let realPath: string
    try {
      realPath = await realpath(path)
    } catch {
      response.writeHead(404, corsHeaders).end()
      return
    }
    const roots = await Promise.all(this.#getLocalResourceRoots(panel).map((root) => realpath(root).catch(() => '')))
    if (!roots.some((root) => root && isInside(realPath, root))) {
      this.#options.log?.(`[webviews] blocked resource outside of localResourceRoots: ${path}`)
      response.writeHead(403, corsHeaders).end()
      return
    }
    const stats = await stat(realPath)
    if (!stats.isFile()) {
      response.writeHead(404, corsHeaders).end()
      return
    }
    response.writeHead(200, {
      ...corsHeaders,
      'Cache-Control': 'no-cache',
      'Content-Length': stats.size,
      'Content-Type': getContentType(realPath),
    })
    await new Promise<void>((resolve, reject) => {
      const stream = createReadStream(realPath)
      stream.on('error', reject)
      stream.on('end', resolve)
      stream.pipe(response)
    })
  }

  #handleEvents(panel: WebviewPanelState, request: IncomingMessage, response: ServerResponse): void {
    response.writeHead(200, {
      ...corsHeaders,
      'Cache-Control': 'no-cache',
      'Content-Type': 'text/event-stream',
    })
    response.write(': connected\n\n')
    const client: EventClient = { response }
    panel.clients.add(client)
    this.#setVisible(panel, true)
    for (const message of panel.pendingMessages.splice(0)) {
      response.write(`data: ${stringifyMessage({ data: message, type: 'message' })}\n\n`)
    }
    request.on('close', () => {
      panel.clients.delete(client)
      if (panel.clients.size === 0) {
        // Lvce Editor removes the frame of a hidden or closed tab.
        this.#setVisible(panel, false)
      }
    })
  }

  async #handleRequest(request: IncomingMessage, response: ServerResponse): Promise<void> {
    // Only the exact host of an open panel is answered, which also rejects
    // DNS rebinding and requests to the plain loopback address.
    const panel = this.panels.find((candidate) => request.headers.host === this.#getHost(candidate))
    if (!panel) {
      response.writeHead(404).end()
      return
    }
    if (request.method === 'OPTIONS') {
      response.writeHead(204, corsHeaders).end()
      return
    }
    const url = new URL(request.url || '/', this.getOrigin(panel))
    const [, ...rest] = url.pathname.split('/')
    const route = rest[0] || 'index.html'
    if (request.method === 'GET' && route === 'index.html') {
      const html = injectApiScript(panel.html, 'vscode-api.js')
      response.writeHead(200, { 'Cache-Control': 'no-store', 'Content-Type': 'text/html; charset=utf-8' })
      response.end(html)
      return
    }
    if (request.method === 'GET' && route === defaultStylesPath) {
      response.writeHead(200, { 'Cache-Control': 'no-store', 'Content-Type': 'text/css; charset=utf-8' })
      response.end(defaultStyles)
      return
    }
    if (request.method === 'GET' && route === 'vscode-api.js') {
      response.writeHead(200, { 'Cache-Control': 'no-store', 'Content-Type': 'text/javascript; charset=utf-8' })
      response.end(getApiScript(panel.state, this.#theme))
      return
    }
    if (request.method === 'GET' && route === 'events') {
      this.#handleEvents(panel, request, response)
      return
    }
    if (request.method === 'GET' && route === 'info') {
      // The outer frame requests this before it loads the inner frame.
      await this.#refreshTheme()
      response.writeHead(200, { ...corsHeaders, 'Content-Type': 'application/json' })
      response.end(
        JSON.stringify({
          enableScripts: Boolean(panel.options.enableScripts),
          enableForms: panel.options.enableForms ?? Boolean(panel.options.enableScripts),
          htmlVersion: panel.htmlVersion,
          title: panel.title,
        }),
      )
      return
    }
    if (request.method === 'POST' && route === 'message') {
      const body = parseMessage(await readBody(request))
      response.writeHead(204, corsHeaders).end()
      // The webview frame sends the messages that queued up while its previous request was pending.
      for (const item of Array.isArray(body) ? body : [body]) {
        if (item?.type === 'message') {
          panel.onDidReceiveMessage.fire(item.data)
        } else if (item?.type === 'setState') {
          panel.state = item.state
        }
      }
      return
    }
    if (request.method === 'GET' && route === 'file') {
      await this.#serveResource(panel, `/${rest.slice(1).join('/')}`, response)
      return
    }
    response.writeHead(404, corsHeaders).end()
  }

  async dispose(): Promise<void> {
    for (const panel of [...this.#panels.values()]) {
      this.disposePanel(panel)
    }
    for (const waiter of this.#waiters.splice(0)) {
      waiter(this.#events.splice(0))
    }
    const server = this.#server
    this.#server = undefined
    if (server) {
      server.closeAllConnections()
      await new Promise<void>((resolve) => server.close(() => resolve()))
    }
    if (this.#directory) {
      await rm(this.#directory, { force: true, recursive: true })
    }
  }
}

// The `vscode.Webview` object of a panel or view.
const createWebviewApi = (webviews: Webviews, panel: WebviewPanelState): any => {
  return {
    asWebviewUri: (uri: Types.Uri) => webviews.asWebviewUri(panel, uri),
    get cspSource() {
      return webviews.getOrigin(panel)
    },
    get html() {
      return panel.html
    },
    set html(value: string) {
      webviews.setHtml(panel, String(value ?? ''))
    },
    onDidReceiveMessage: panel.onDidReceiveMessage.event,
    get options() {
      return panel.options
    },
    set options(value: any) {
      panel.options = { ...value }
      webviews.setHtml(panel, panel.html)
    },
    postMessage: (message: unknown) => Promise.resolve(webviews.postMessage(panel, message)),
  }
}

// The `vscode.WebviewPanel` object for a panel.
export const createWebviewPanelApi = (webviews: Webviews, panel: WebviewPanelState): any => {
  const webview = createWebviewApi(webviews, panel)
  let iconPath: unknown
  const api = {
    get active() {
      return panel.active
    },
    dispose: () => webviews.disposePanel(panel),
    get iconPath() {
      return iconPath
    },
    set iconPath(value: unknown) {
      iconPath = value
      webviews.setIcon(panel, parseIconPath(value))
    },
    onDidChangeViewState: panel.onDidChangeViewState.event,
    onDidDispose: panel.onDidDispose.event,
    get options() {
      return panel.panelOptions
    },
    reveal: () => webviews.reveal(panel),
    get title() {
      return panel.title
    },
    set title(value: string) {
      // Lvce Editor derives the tab title from the file name when the panel opens.
      panel.title = value
    },
    get viewColumn() {
      return panel.isDisposed ? undefined : panel.viewColumn
    },
    get viewType() {
      return panel.viewType
    },
    get visible() {
      return panel.visible
    },
    webview,
  }
  panel.panel = api
  return api
}

// The `vscode.WebviewView` object that `WebviewViewProvider.resolveWebviewView`
// receives. Lvce Editor's side bar shows virtual DOM views only, so a webview
// view opens as a tab in the editor area, like a panel.
export const createWebviewViewApi = (webviews: Webviews, view: WebviewPanelState): any => {
  const api = {
    badge: undefined as unknown,
    description: undefined as string | undefined,
    onDidChangeVisibility: view.onDidChangeVisibility.event,
    onDidDispose: view.onDidDispose.event,
    show: () => webviews.reveal(view),
    get title() {
      return view.title
    },
    set title(value: string | undefined) {
      // Lvce Editor derives the tab title from the file name when the view opens.
      view.title = value ?? ''
    },
    get viewType() {
      return view.viewType
    },
    get visible() {
      return view.visible
    },
    webview: createWebviewApi(webviews, view),
  }
  view.panel = api
  return api
}
