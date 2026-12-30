// Completions that show what the extension sees at the moment of the request, for
// files named probe.editorconfig. Version and event counts come from the document
// and its change events, so a lost or late change is visible in the editor.
const vscode = require('vscode')

exports.activate = (context) => {
  let versions = []
  let mirror
  context.subscriptions.push(
    vscode.workspace.onDidChangeTextDocument(({ contentChanges, document }) => {
      if (!document.fileName.endsWith('/probe.editorconfig')) {
        return
      }
      versions.push(document.version)
      // Applies the changes the way a language server with incremental sync does.
      for (const change of contentChanges) {
        const text = mirror ?? ''
        mirror = text.slice(0, change.rangeOffset) + change.text + text.slice(change.rangeOffset + change.rangeLength)
      }
    }),
    vscode.workspace.onDidOpenTextDocument((document) => {
      if (document.fileName.endsWith('/probe.editorconfig')) {
        mirror = document.getText()
        versions = [document.version]
      }
    }),
    vscode.languages.registerCompletionItemProvider(
      { pattern: '**/probe.editorconfig' },
      {
        provideCompletionItems(document, position) {
          mirror ??= document.getText()
          const line = document.lineAt(position.line).text
          const increasing = versions.every((version, index) => index === 0 || version === versions[index - 1] + 1)
          const consistent = increasing && mirror === document.getText()
          const item = new vscode.CompletionItem(`${line}_seen_${consistent ? 'consistent' : 'inconsistent'}`)
          item.detail = `version ${document.version}`
          item.range = new vscode.Range(position.line, 0, position.line, position.character)
          return [item]
        },
      },
    ),
  )
}
