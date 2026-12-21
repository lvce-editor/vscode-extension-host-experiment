// Outer frame of a VS Code webview in Lvce Editor, like VS Code's webview host
// frame. It shows the panel's HTML in an inner frame served by the Node process
// and relays messages: Node -> frame through server-sent events, frame -> Node
// through POST requests. The inner frame talks to this frame over a
// MessagePort, see getApiScript in src/host/Webviews.ts.

import { parseMessage, stringifyMessage } from '../host/WebviewMessages.ts'

interface InitializeOptions {
  readonly url: string
  readonly title: string
}

interface PanelInfo {
  readonly enableScripts: boolean
  readonly enableForms: boolean
}

let panelUrl = ''
let frame: HTMLIFrameElement | undefined
let port: MessagePort | undefined
let pending: unknown[] = []

let outgoing: unknown[] = []
let isSending = false

// Messages must arrive in order, as in VS Code: protocols like Codex's RPC
// refer to earlier messages. Concurrent requests could overtake each other, so
// one request is sent at a time, with the messages queued in the meantime.
const sendQueued = async (): Promise<void> => {
  isSending = true
  try {
    while (outgoing.length > 0) {
      const batch = outgoing
      outgoing = []
      try {
        await fetch(`${panelUrl}message`, {
          body: stringifyMessage(batch),
          headers: { 'Content-Type': 'application/json' },
          method: 'POST',
        })
      } catch (error) {
        console.error(`[vscode-webview] failed to send ${batch.length} messages: ${error}`)
      }
    }
  } finally {
    isSending = false
  }
}

const post = (message: unknown): void => {
  outgoing.push(message)
  if (!isSending) {
    void sendQueued()
  }
}

const sendToFrame = (message: unknown): void => {
  if (port) {
    port.postMessage(message)
  } else {
    pending.push(message)
  }
}

const getSandbox = (info: PanelInfo): string => {
  const tokens = ['allow-same-origin', 'allow-pointer-lock', 'allow-downloads']
  if (info.enableScripts) {
    tokens.push('allow-scripts')
  }
  if (info.enableForms) {
    tokens.push('allow-forms')
  }
  return tokens.join(' ')
}

// Loads (or reloads, after `webview.html` changed) the inner frame.
const load = async (): Promise<void> => {
  const response = await fetch(`${panelUrl}info`)
  const info: PanelInfo = await response.json()
  port?.close()
  port = undefined
  frame?.remove()
  const iframe = document.createElement('iframe')
  iframe.className = 'VscodeWebview'
  iframe.setAttribute('sandbox', getSandbox(info))
  iframe.setAttribute('allow', 'clipboard-read; clipboard-write')
  iframe.addEventListener('load', () => {
    if (frame !== iframe || !iframe.contentWindow) {
      return
    }
    const channel = new MessageChannel()
    channel.port1.onmessage = (event) => {
      post(event.data)
    }
    iframe.contentWindow.postMessage({ type: 'lvce-vscode-webview-port' }, new URL(panelUrl).origin, [channel.port2])
    port = channel.port1
    for (const message of pending) {
      port.postMessage(message)
    }
    pending = []
  })
  iframe.src = `${panelUrl}index.html`
  frame = iframe
  document.body.append(iframe)
}

const initialize = async ({ title, url }: InitializeOptions): Promise<void> => {
  panelUrl = url
  document.title = title
  const events = new EventSource(`${panelUrl}events`)
  events.onmessage = (event) => {
    const message = parseMessage(event.data)
    if (message.type === 'message') {
      sendToFrame(message.data)
    } else if (message.type === 'html') {
      void load()
    }
  }
  await load()
}

// Provided by Lvce Editor's preview-injected.js, loaded before this script.
;(globalThis as any).lvceRpc({ initialize })
