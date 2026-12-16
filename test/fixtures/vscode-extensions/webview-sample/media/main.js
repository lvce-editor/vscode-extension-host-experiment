// @ts-check
const vscode = acquireVsCodeApi()

window.addEventListener('message', (event) => {
  const message = event.data
  switch (message.type) {
    case 'greeting':
      document.getElementById('status').textContent = message.text
      break
    case 'count':
      document.getElementById('count').textContent = `Count: ${message.count}`
      vscode.setState({ count: message.count })
      break
  }
})

document.getElementById('increment').addEventListener('click', () => {
  vscode.postMessage({ type: 'increment', amount: 1 })
})

vscode.postMessage({ type: 'ready' })
