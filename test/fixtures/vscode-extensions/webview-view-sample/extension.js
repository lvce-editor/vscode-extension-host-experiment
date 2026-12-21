// A VS Code extension with a webview view in its own view container, like the
// chat views of Claude Code and Codex. It has no activation events: VS Code
// implies `onView:webviewViewSample.chat` from `contributes.views`.
const vscode = require('vscode')
const { randomBytes } = require('node:crypto')

const getHtml = (webview, extensionUri) => {
  const media = vscode.Uri.joinPath(extensionUri, 'media')
  const scriptUri = webview.asWebviewUri(vscode.Uri.joinPath(media, 'main.js'))
  const nonce = randomBytes(16).toString('base64')
  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta
      http-equiv="Content-Security-Policy"
      content="default-src 'none'; style-src ${webview.cspSource} 'unsafe-inline'; script-src 'nonce-${nonce}';"
    />
    <title>Sample Chat</title>
  </head>
  <body>
    <h1 class="Heading">Sample Chat</h1>
    <p id="status">Loading</p>
    <input id="input" aria-label="Message" />
    <ul id="replies"></ul>
    <script nonce="${nonce}" src="${scriptUri}"></script>
  </body>
</html>`
}

class ChatViewProvider {
  constructor(context) {
    this.context = context
    this.resolveCount = 0
  }

  resolveWebviewView(webviewView) {
    this.resolveCount++
    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [vscode.Uri.joinPath(this.context.extensionUri, 'media')],
    }
    webviewView.webview.onDidReceiveMessage((message) => {
      switch (message.type) {
        case 'ready':
          webviewView.webview.postMessage({ type: 'init', extensionId: this.context.extension.id })
          break
        case 'send':
          webviewView.webview.postMessage({ type: 'reply', text: `Echo: ${message.text}` })
          break
      }
    })
    webviewView.webview.html = getHtml(webviewView.webview, this.context.extensionUri)
  }
}

exports.activate = (context) => {
  const provider = new ChatViewProvider(context)
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider('webviewViewSample.chat', provider, {
      webviewOptions: { retainContextWhenHidden: true },
    }),
  )
  return { provider }
}

exports.deactivate = () => {}
