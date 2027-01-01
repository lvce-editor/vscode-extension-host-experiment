// Runs the webview sample extension (test/fixtures) in the Node host and plays
// the part of Lvce Editor's outer webview frame over HTTP.
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { type IncomingHttpHeaders, type IncomingMessage, request as httpRequest } from 'node:http'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { ExtensionHost, installVscodeModule } from '../src/host/ExtensionHost.ts'
import { getIconUrl, parseContainerIcon, parseIconPath } from '../src/host/WebviewIcons.ts'
import { createWebviewTheme, defaultTheme } from '../src/host/WebviewTheme.ts'
import { getNonce, injectApiScript, webviewFileExtension } from '../src/host/Webviews.ts'

const extensionsPath = fileURLToPath(new URL('fixtures/vscode-extensions', import.meta.url))

let host: ExtensionHost
let workspace: string
let storage: string

before(async () => {
  workspace = await mkdtemp(join(tmpdir(), 'vscode-webviews-test-'))
  storage = await mkdtemp(join(tmpdir(), 'vscode-webviews-storage-'))
  host = new ExtensionHost({ extensionsPath, storagePath: storage, workspaceFolder: workspace })
  installVscodeModule(host)
  await host.start()
})

after(async () => {
  await host?.dispose()
  await rm(workspace, { force: true, recursive: true })
  await rm(storage, { force: true, recursive: true })
})

const lightTheme = { css: ':root {\n  --MainBackground: #fafafa;\n  --WorkbenchForeground: #123456;\n}', id: 'light' }

const readIconUrl = async (path: string): Promise<string> => {
  return `data:image/svg+xml;base64,${await readFile(join(extensionsPath, path), 'base64')}`
}

const decodeIcon = (icon: string | undefined): string => {
  assert.ok(icon)
  assert.match(icon, /^data:image\/svg\+xml;base64,/)
  return Buffer.from(icon.slice(icon.indexOf(',') + 1), 'base64').toString()
}

interface Response {
  readonly status: number
  readonly headers: IncomingHttpHeaders
  readonly stream: IncomingMessage
  text(): Promise<string>
  json(): Promise<any>
}

// Browsers resolve every subdomain of localhost to the loopback address. Node
// may not, so requests go to 127.0.0.1 with the url's host in the Host header.
const request = (
  url: string,
  { body, host, method = 'GET' }: { body?: string; host?: string; method?: string } = {},
) => {
  const { pathname, port, search } = new URL(url)
  return new Promise<Response>((resolve, reject) => {
    const outgoing = httpRequest(
      { headers: { host: host ?? new URL(url).host }, host: '127.0.0.1', method, path: pathname + search, port },
      (stream) => {
        const text = async () => {
          let result = ''
          stream.setEncoding('utf8')
          for await (const chunk of stream) {
            result += chunk
          }
          return result
        }
        resolve({
          headers: stream.headers,
          json: async () => JSON.parse(await text()),
          status: stream.statusCode!,
          stream,
          text,
        })
      },
    )
    outgoing.on('error', reject)
    outgoing.end(body)
  })
}

const getText = async (url: string): Promise<string> => {
  const response = await request(url)
  assert.equal(response.status, 200, url)
  return response.text()
}

// Reads server-sent events from the panel's event stream.
const connectEvents = async (url: string) => {
  const response = await request(url)
  assert.equal(response.headers['content-type'], 'text/event-stream')
  const { stream } = response
  stream.setEncoding('utf8')
  const iterator = stream[Symbol.asyncIterator]()
  let buffer = ''
  const next = async (): Promise<any> => {
    for (;;) {
      const index = buffer.indexOf('\n\n')
      if (index !== -1) {
        const block = buffer.slice(0, index)
        buffer = buffer.slice(index + 2)
        const data = block
          .split('\n')
          .filter((line) => line.startsWith('data: '))
          .map((line) => line.slice('data: '.length))
          .join('\n')
        if (data) {
          return JSON.parse(data)
        }
        continue
      }
      const { done, value } = await iterator.next()
      if (done) {
        throw new Error('event stream ended')
      }
      buffer += value
    }
  }
  return { close: () => stream.destroy(), next }
}

const post = async (url: string, body: unknown): Promise<void> => {
  const response = await request(url, { body: JSON.stringify(body), method: 'POST' })
  assert.equal(response.status, 204)
}

test('the api script is inserted with the nonce of the webview', () => {
  const html = `<html><head><meta http-equiv="Content-Security-Policy" content="script-src 'nonce-abc+/='"></head></html>`
  assert.equal(getNonce(html), 'abc+/=')
  assert.equal(
    injectApiScript(html, 'vscode-api.js'),
    `<html><head><script src="vscode-api.js" nonce="abc+/="></script><meta http-equiv="Content-Security-Policy" content="script-src 'nonce-abc+/='"></head></html>`,
  )
  assert.equal(injectApiScript('<p>no head</p>', 'a.js'), '<script src="a.js"></script><p>no head</p>')
  assert.equal(
    injectApiScript('<HTML lang="en"><body></body></HTML>', 'a.js'),
    '<HTML lang="en"><head><script src="a.js"></script></head><body></body></HTML>',
  )
})

test('the bridge can list and run contributed commands', () => {
  assert.deepEqual(host.getContributedCommands(), [
    {
      extensionId: 'lvce-experiment.webview-sample',
      id: 'webviewSample.open',
      title: 'Webview Sample: Open Webview Sample',
    },
  ])
})

test('a webview panel serves its html and resources and exchanges messages', async () => {
  const windowEvents = host.webviews.waitForWindowEvents()
  assert.equal(await host.runCommand('webviewSample.open'), 'webviewSample')
  const [openEvent] = await windowEvents
  assert.equal(openEvent.type, 'open')
  assert.ok(openEvent.uri.endsWith(`Webview Sample${webviewFileExtension}`), openEvent.uri)
  // The tab label is the panel title, not the file name.
  assert.equal(openEvent.title, 'Webview Sample')
  assert.equal(openEvent.icon, await readIconUrl('webview-sample/media/tab-dark.svg'))

  // The worker of the Lvce webview reads this file.
  const { title, url } = JSON.parse(await readFile(openEvent.uri, 'utf8'))
  assert.equal(title, 'Webview Sample')
  assert.match(url, /^http:\/\/[0-9a-f]{32}\.localhost:\d+\/$/)
  const origin = new URL(url).origin

  const info = await (await request(`${url}info`)).json()
  assert.equal(info.enableScripts, true)

  const html = await getText(`${url}index.html`)
  const nonce = getNonce(html)
  assert.ok(nonce)
  assert.ok(html.includes(`<head><script src="vscode-api.js" nonce="${nonce}"></script>`))
  assert.ok(html.includes(`style-src ${origin};`), 'cspSource is the origin of the panel')
  assert.equal(await getText(url), html)

  const apiScript = await getText(`${url}vscode-api.js`)
  assert.ok(apiScript.includes('globalThis.acquireVsCodeApi'))
  assert.ok(apiScript.includes('vscode-defaults.css'), 'the api script links the default styles')
  const defaults = await request(`${url}vscode-defaults.css`)
  assert.equal(defaults.status, 200)
  assert.equal(defaults.headers['content-type'], 'text/css; charset=utf-8')
  assert.ok((await defaults.text()).startsWith('@layer lvce-webview-defaults {'))

  // asWebviewUri resources inside the localResourceRoots.
  const styleUrl = /<link href="([^"]+)"/.exec(html)![1]
  assert.ok(styleUrl.startsWith(`${url}file/`), styleUrl)
  const style = await request(styleUrl)
  assert.equal(style.status, 200)
  assert.equal(style.headers['content-type'], 'text/css; charset=utf-8')
  assert.match(await style.text(), /rgb\(0, 128, 0\)/)

  // Files outside of the localResourceRoots are not served.
  const outside = join(workspace, 'secret.txt')
  await writeFile(outside, 'secret')
  assert.equal((await request(`${url}file${outside}`)).status, 403)
  assert.equal((await request(`${url}file${join(extensionsPath, 'webview-sample/package.json')}`)).status, 403)
  assert.equal((await request(`${url}file/..%2f..%2fetc%2fpasswd`)).status, 403)
  // Only the panel's own host is answered.
  assert.equal((await request(`${url}index.html`, { host: `127.0.0.1:${new URL(url).port}` })).status, 404)
  assert.equal((await request(`${url}index.html`, { host: `localhost:${new URL(url).port}` })).status, 404)
  assert.equal(
    (await request(`${url}index.html`, { host: `${'0'.repeat(32)}.localhost:${new URL(url).port}` })).status,
    404,
  )

  const panel = host.webviews.panels[0]
  const events = await connectEvents(`${url}events`)
  try {
    assert.equal(panel.visible, true)
    // webview -> extension -> webview
    await post(`${url}message`, { data: { type: 'ready' }, type: 'message' })
    assert.deepEqual(await events.next(), {
      data: { text: 'Hello from lvce-experiment.webview-sample', type: 'greeting' },
      type: 'message',
    })
    await post(`${url}message`, { data: { amount: 2, type: 'increment' }, type: 'message' })
    assert.deepEqual(await events.next(), { data: { count: 2, type: 'count' }, type: 'message' })

    // setState is returned by getState after the frame reloads.
    await post(`${url}message`, { state: { count: 2 }, type: 'setState' })
    assert.ok((await getText(`${url}vscode-api.js`)).includes('let state = {"count":2}'))

    // Setting the html again reloads the frame.
    panel.panel.webview.html = '<p>changed</p>'
    assert.deepEqual(await events.next(), { type: 'html', version: 2 })
    assert.equal(await getText(`${url}index.html`), '<script src="vscode-api.js"></script><p>changed</p>')
  } finally {
    events.close()
  }

  // Disposing the panel closes its tab.
  let disposed = false
  panel.panel.onDidDispose(() => {
    disposed = true
  })
  // The sample changes its icon when the count is 2.
  assert.deepEqual(await host.webviews.waitForWindowEvents(), [
    { icon: await readIconUrl('webview-sample/media/tab-done.svg'), type: 'icon', uri: openEvent.uri },
  ])
  const closeEvents = host.webviews.waitForWindowEvents()
  panel.panel.dispose()
  assert.equal(disposed, true)
  assert.deepEqual(await closeEvents, [{ type: 'close', uri: openEvent.uri }])
  assert.equal((await request(`${url}index.html`)).status, 404)
  assert.equal(host.missingApi.size, 0, [...host.missingApi].join(', '))
})

test('each panel has its own origin', async () => {
  const first = host.vscode.window.createWebviewPanel('first', 'First', 1, {})
  const second = host.vscode.window.createWebviewPanel('second', 'Second / Title', 1, {})
  try {
    assert.match(first.webview.cspSource, /^http:\/\/[0-9a-f]{32}\.localhost:\d+$/)
    assert.notEqual(first.webview.cspSource, second.webview.cspSource)
    const [, secondPanel] = host.webviews.panels
    // Characters that file names cannot contain are replaced.
    assert.ok(secondPanel.uri.endsWith(`Second _ Title${webviewFileExtension}`), secondPanel.uri)
    // Requests are routed by host, so each host serves only its own panel.
    const secondHost = new URL(second.webview.cspSource).host
    const firstUrl = `${first.webview.cspSource}/index.html`
    assert.equal((await request(firstUrl)).status, 200)
    assert.equal((await request(firstUrl, { host: secondHost })).status, 200)
    second.webview.html = '<p>second</p>'
    assert.equal(
      await (await request(firstUrl, { host: secondHost })).text(),
      '<script src="vscode-api.js"></script><p>second</p>',
    )
  } finally {
    first.dispose()
    second.dispose()
  }
  assert.equal(host.webviews.panels.length, 0)
})

test('a webview view opens as a tab, is resolved by its provider and exchanges messages', async () => {
  const viewId = 'webviewViewSample.chat'
  assert.deepEqual(
    host.getContributedViews().map(({ containerId, id, name, type }) => ({ containerId, id, name, type })),
    [{ containerId: 'webviewViewSample', id: viewId, name: 'Sample Chat', type: 'webview' }],
  )
  // No activation events: `onView:<id>` is implied by `contributes.views`.
  assert.equal(host.isActive('lvce-experiment.webview-view-sample'), false)
  // Events of the panels of earlier tests.
  await host.webviews.waitForWindowEvents(1)
  const windowEvents = host.webviews.waitForWindowEvents()
  // Codex opens its view with the container command, then `<viewId>.focus`.
  await host.vscode.commands.executeCommand('workbench.view.extension.webviewViewSample')
  assert.equal(host.isActive('lvce-experiment.webview-view-sample'), true)
  const [openEvent] = await windowEvents
  assert.equal(openEvent.type, 'open')
  assert.ok(openEvent.uri.endsWith(`Sample Chat${webviewFileExtension}`), openEvent.uri)
  assert.equal(openEvent.title, 'Sample Chat')
  // The shape of the view container's icon in the icon color of the theme.
  const containerIcon = decodeIcon(openEvent.icon)
  assert.ok(containerIcon.includes(await readIconUrl('webview-view-sample/media/icon.svg')))
  assert.ok(containerIcon.includes(`flood-color="${defaultTheme.variables['icon-foreground']}"`))
  const { title, url } = JSON.parse(await readFile(openEvent.uri, 'utf8'))
  assert.equal(title, 'Sample Chat')

  const view = host.webviewViews.get(viewId)
  assert.ok(view)
  assert.equal(view.kind, 'view')
  assert.equal(view.panelOptions.retainContextWhenHidden, true)
  const api = view.panel
  assert.equal(api.viewType, viewId)
  assert.equal(api.title, 'Sample Chat')
  assert.equal(api.webview.cspSource, new URL(url).origin)

  // The provider set the options and html.
  const info = await (await request(`${url}info`)).json()
  assert.equal(info.enableScripts, true)
  const html = await getText(`${url}index.html`)
  assert.ok(html.includes('<h1 class="Heading">Sample Chat</h1>'))
  const scriptUrl = /<script nonce="[^"]+" src="([^"]+)"/.exec(html)![1]
  assert.match(await getText(scriptUrl), /acquireVsCodeApi\(\)/)

  const visibility: boolean[] = []
  api.onDidChangeVisibility(() => visibility.push(api.visible))
  const events = await connectEvents(`${url}events`)
  try {
    await post(`${url}message`, { data: { type: 'ready' }, type: 'message' })
    assert.deepEqual(await events.next(), {
      data: { extensionId: 'lvce-experiment.webview-view-sample', type: 'init' },
      type: 'message',
    })
    await post(`${url}message`, { data: { text: 'hello', type: 'send' }, type: 'message' })
    assert.deepEqual(await events.next(), { data: { text: 'Echo: hello', type: 'reply' }, type: 'message' })
    // Messages that queued up in the webview frame arrive in one request, in order.
    await post(`${url}message`, [
      { data: { text: 'first', type: 'send' }, type: 'message' },
      { data: { text: 'second', type: 'send' }, type: 'message' },
    ])
    assert.deepEqual(await events.next(), { data: { text: 'Echo: first', type: 'reply' }, type: 'message' })
    assert.deepEqual(await events.next(), { data: { text: 'Echo: second', type: 'reply' }, type: 'message' })
  } finally {
    events.close()
  }
  // Closing the frame's event stream hides the view.
  await new Promise((resolve) => setTimeout(resolve, 100))
  assert.deepEqual(visibility, [false])

  // Focusing the view again reveals the same tab instead of resolving a new view.
  const revealEvents = host.webviews.waitForWindowEvents()
  await host.vscode.commands.executeCommand(`${viewId}.focus`)
  assert.deepEqual(await revealEvents, [
    { icon: openEvent.icon, title: 'Sample Chat', type: 'open', uri: openEvent.uri },
  ])
  const activated = await host.activate('lvce-experiment.webview-view-sample')
  assert.equal((activated?.exports as any).provider.resolveCount, 1)
  assert.equal(host.missingApi.size, 0, [...host.missingApi].join(', '))

  let disposed = false
  api.onDidDispose(() => {
    disposed = true
  })
  host.webviews.disposePanel(view)
  assert.equal(disposed, true)
  assert.equal(host.webviewViews.has(viewId), false)
})

test('showing a view without a provider fails after the timeout', async () => {
  assert.equal(await host.showWebviewView('unknown.view', { timeout: 10 }), false)
  assert.equal(host.webviews.panels.length, 0)
})

test('webviews load with the color theme that the bridge sends', async () => {
  const css = (color: string) => `:root {\n  --MainBackground: ${color};\n}`
  const kinds: number[] = []
  const listener = host.vscode.window.onDidChangeActiveColorTheme(({ kind }: any) => kinds.push(kind))
  const panel = host.vscode.window.createWebviewPanel('theme', 'Theme', 1, {})
  const url = `${panel.webview.cspSource}/`
  try {
    await host.webviews.waitForWindowEvents(1)
    // The bridge is not waiting for events: the frame loads without asking for the theme.
    assert.equal((await request(`${url}info`)).status, 200)
    assert.match(await getText(`${url}vscode-api.js`), /--vscode-editor-background: #1f1f1f;/)

    const events = host.webviews.waitForWindowEvents()
    const info = request(`${url}info`)
    assert.deepEqual(await events, [{ type: 'theme' }])
    host.setTheme({ css: css('#fafafa'), id: 'light' })
    assert.equal((await info).status, 200)
    assert.match(await getText(`${url}vscode-api.js`), /--vscode-editor-background: #fafafa;/)
    assert.equal(host.vscode.window.activeColorTheme.kind, 1)
    assert.deepEqual(kinds, [1])

    // The frame also loads when the bridge does not answer.
    const unanswered = host.webviews.waitForWindowEvents()
    const lateInfo = request(`${url}info`)
    await unanswered
    assert.equal((await lateInfo).status, 200)
  } finally {
    listener.dispose()
    panel.dispose()
    host.setTheme(undefined)
  }
})

test('the tab icon follows iconPath and the color theme', async () => {
  const { Uri, window } = host.vscode
  const media = Uri.file(join(extensionsPath, 'webview-sample/media'))
  const getIcon = (name: string) => readIconUrl(`webview-sample/media/${name}.svg`)
  await host.webviews.waitForWindowEvents(1)
  const openEvents = host.webviews.waitForWindowEvents()
  const panel = window.createWebviewPanel('icons', 'Icons', 1, {})
  try {
    const [{ uri }] = host.webviews.panels
    assert.equal(panel.iconPath, undefined)
    assert.deepEqual(await openEvents, [{ title: 'Icons', type: 'open', uri }])

    const setEvents = host.webviews.waitForWindowEvents()
    const iconPath = { dark: Uri.joinPath(media, 'tab-dark.svg'), light: Uri.joinPath(media, 'tab-light.svg') }
    panel.iconPath = iconPath
    assert.equal(panel.iconPath, iconPath)
    assert.deepEqual(await setEvents, [{ icon: await getIcon('tab-dark'), type: 'icon', uri }])

    const themeEvents = host.webviews.waitForWindowEvents()
    host.setTheme(lightTheme)
    assert.deepEqual(await themeEvents, [{ icon: await getIcon('tab-light'), type: 'icon', uri }])

    // While the bridge is busy, a waiting open event gets the latest icon.
    panel.reveal()
    panel.iconPath = Uri.joinPath(media, 'tab-done.svg')
    assert.deepEqual(await host.webviews.waitForWindowEvents(), [
      { icon: await getIcon('tab-done'), title: 'Icons', type: 'open', uri },
    ])

    // An icon that cannot be read is like no icon.
    const missingEvents = host.webviews.waitForWindowEvents()
    panel.iconPath = Uri.joinPath(media, 'missing.svg')
    assert.deepEqual(await missingEvents, [{ icon: '', type: 'icon', uri }])
    assert.ok(host.logs.some((line) => line.includes('cannot use the icon of icons')))
  } finally {
    panel.dispose()
    host.setTheme(undefined)
  }
  panel.iconPath = undefined
  assert.deepEqual(
    (await host.webviews.waitForWindowEvents()).map(({ type }) => type),
    ['close'],
  )
})

test('tab icons are image urls', () => {
  const { Uri } = host.vscode
  const getUrl = (icon: unknown) => getIconUrl(parseIconPath(icon)!, defaultTheme)
  assert.equal(getUrl(Uri.parse('https://example.com/icon.png')), 'https://example.com/icon.png')
  assert.equal(getUrl(Uri.parse('data:image/png;base64,AAAA')), 'data:image/png;base64,AAAA')
  assert.throws(() => getUrl(Uri.parse('http://example.com/icon.png')), /unsupported scheme http/)
  assert.throws(() => getUrl(Uri.file(join(extensionsPath, 'webview-sample/package.json'))), /unsupported image type/)
  assert.equal(parseIconPath(undefined), undefined)
  assert.equal(parseIconPath(new host.vscode.ThemeIcon('gear')), undefined)

  // View containers can have a codicon instead of an image.
  assert.equal(parseContainerIcon(extensionsPath, '$(gear)'), undefined)
  assert.equal(parseContainerIcon(extensionsPath, undefined), undefined)
  const containerIcon = parseContainerIcon(extensionsPath, 'webview-view-sample/media/icon.svg')!
  assert.match(decodeIcon(getIconUrl(containerIcon, createWebviewTheme(lightTheme))), /flood-color="#123456"/)
})
