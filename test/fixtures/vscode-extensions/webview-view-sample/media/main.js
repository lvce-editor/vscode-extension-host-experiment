// Like a chat view: the page asks the extension for its state, shows the
// answer and sends what is typed into the input when Enter is pressed.
// (Lvce Editor's webview frame does not allow forms, see the README.)
const vscode = acquireVsCodeApi()
const status = document.getElementById('status')
const input = document.getElementById('input')
const replies = document.getElementById('replies')

window.addEventListener('message', (event) => {
  const message = event.data
  switch (message.type) {
    case 'init':
      status.textContent = `Signed out (${message.extensionId})`
      break
    case 'reply': {
      const item = document.createElement('li')
      item.textContent = message.text
      replies.append(item)
      break
    }
  }
})

input.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    vscode.postMessage({ type: 'send', text: input.value })
    input.value = ''
  }
})

vscode.postMessage({ type: 'ready' })
