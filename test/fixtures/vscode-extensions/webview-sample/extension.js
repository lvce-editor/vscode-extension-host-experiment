// A VS Code extension that uses a webview panel like the official webview
// samples: a nonce-based CSP, scripts and styles loaded through asWebviewUri,
// and messages in both directions.
const vscode = require('vscode')
const { randomBytes } = require('node:crypto')

const getHtml = (webview, extensionUri) => {
  const media = vscode.Uri.joinPath(extensionUri, 'media')
  const scriptUri = webview.asWebviewUri(vscode.Uri.joinPath(media, 'main.js'))
  const styleUri = webview.asWebviewUri(vscode.Uri.joinPath(media, 'main.css'))
  const iconUri = webview.asWebviewUri(vscode.Uri.joinPath(media, 'icon.svg'))
  const nonce = randomBytes(16).toString('base64')
  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta
      http-equiv="Content-Security-Policy"
      content="default-src 'none'; img-src ${webview.cspSource}; style-src ${webview.cspSource}; script-src 'nonce-${nonce}';"
    />
    <link href="${styleUri}" rel="stylesheet" />
    <title>Webview Sample</title>
  </head>
  <body>
    <h1 class="Heading">Webview Sample</h1>
    <img class="Icon" src="${iconUri}" alt="icon" width="32" height="32" />
    <p id="status">Waiting for the extension</p>
    <button id="increment">Increment</button>
    <p id="count">Count: 0</p>
    <script nonce="${nonce}" src="${scriptUri}"></script>
  </body>
</html>`
}

exports.activate = (context) => {
  context.subscriptions.push(
    vscode.commands.registerCommand('webviewSample.open', () => {
      const panel = vscode.window.createWebviewPanel('webviewSample', 'Webview Sample', vscode.ViewColumn.One, {
        enableScripts: true,
        localResourceRoots: [vscode.Uri.joinPath(context.extensionUri, 'media')],
      })
      const media = vscode.Uri.joinPath(context.extensionUri, 'media')
      panel.iconPath = {
        dark: vscode.Uri.joinPath(media, 'tab-dark.svg'),
        light: vscode.Uri.joinPath(media, 'tab-light.svg'),
      }
      let count = 0
      panel.webview.onDidReceiveMessage((message) => {
        switch (message.type) {
          case 'ready':
            panel.webview.postMessage({ type: 'greeting', text: `Hello from ${context.extension.id}` })
            break
          case 'increment':
            count += message.amount
            if (count === 2) {
              panel.iconPath = vscode.Uri.joinPath(media, 'tab-done.svg')
            }
            panel.webview.postMessage({ type: 'count', count })
            break
        }
      })
      panel.webview.html = getHtml(panel.webview, context.extensionUri)
      return panel.viewType
    }),
  )
}

exports.deactivate = () => {}
