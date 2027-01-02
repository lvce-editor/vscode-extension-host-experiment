// Completions that show what an extension sees at the moment of the request:
//   probe.editorconfig    the current line, and whether change events, versions and
//                         text agree, so that a lost or late change is visible
//   events.editorconfig   the document events of the other files, in their order
//   tabs.editorconfig     the tabs of the other files that opened or closed after activation
// It also publishes a diagnostic for late.md at once and a second one 3 seconds later.
const { basename } = require('node:path')
const vscode = require('vscode')

const isProbe = (document) => document.fileName.endsWith('/probe.editorconfig')

exports.activate = (context) => {
  const events = []
  const tabEvents = []
  let versions = []
  let mirror
  const log = (type, document) => {
    if (document.languageId === 'editorconfig' && !document.fileName.endsWith('/events.editorconfig')) {
      const dirty = document.isDirty ? '_dirty' : ''
      events.push(
        `${events.length + 1}_${type}_${basename(document.fileName, '.editorconfig')}_v${document.version}${dirty}`,
      )
    }
  }
  const open = (document) => {
    log('open', document)
    if (isProbe(document)) {
      mirror = document.getText()
      versions = [document.version]
    }
  }
  const diagnostics = vscode.languages.createDiagnosticCollection('text-probe')
  const publishLate = (document) => {
    if (document.fileName.endsWith('/late.md')) {
      const lines = [0, 2].map((line) => new vscode.Diagnostic(new vscode.Range(line, 0, line, 3), `line ${line}`))
      diagnostics.set(document.uri, lines.slice(0, 1))
      setTimeout(() => diagnostics.set(document.uri, lines), 3000)
    }
  }
  vscode.workspace.textDocuments.forEach(open)
  vscode.workspace.textDocuments.forEach(publishLate)
  context.subscriptions.push(
    diagnostics,
    vscode.workspace.onDidOpenTextDocument(open),
    vscode.workspace.onDidOpenTextDocument(publishLate),
    vscode.window.tabGroups.onDidChangeTabs(({ closed, opened }) => {
      for (const [type, tabs] of Object.entries({ closed, opened })) {
        for (const { label } of tabs.filter(({ label }) => label !== 'tabs.editorconfig')) {
          tabEvents.push(`${type}_${basename(label, '.editorconfig')}`)
        }
      }
    }),
    vscode.workspace.onDidSaveTextDocument((document) => log('save', document)),
    vscode.workspace.onDidCloseTextDocument((document) => log('close', document)),
    vscode.workspace.onDidChangeTextDocument(({ contentChanges, document }) => {
      // The host also fires this event, without changes, when the dirty state changes.
      log(contentChanges.length > 0 ? 'change' : document.isDirty ? 'touched' : 'clean', document)
      if (!isProbe(document) || contentChanges.length === 0) {
        return
      }
      versions.push(document.version)
      // Applies the changes the way a language server with incremental sync does.
      for (const change of contentChanges) {
        mirror =
          mirror.slice(0, change.rangeOffset) + change.text + mirror.slice(change.rangeOffset + change.rangeLength)
      }
    }),
    vscode.languages.registerCompletionItemProvider(
      { pattern: '**/probe.editorconfig' },
      {
        provideCompletionItems(document, position) {
          const line = document.lineAt(position.line).text
          const increasing = versions.every((version, index) => index === 0 || version === versions[index - 1] + 1)
          const consistent = increasing && versions.at(-1) === document.version && mirror === document.getText()
          const item = new vscode.CompletionItem(`${line}_seen_${consistent ? 'consistent' : 'inconsistent'}`)
          item.detail = `version ${document.version}`
          item.range = new vscode.Range(position.line, 0, position.line, position.character)
          return [item]
        },
      },
    ),
    vscode.languages.registerCompletionItemProvider(
      { pattern: '**/events.editorconfig' },
      { provideCompletionItems: () => events.map((event) => new vscode.CompletionItem(event)) },
    ),
    vscode.languages.registerCompletionItemProvider(
      { pattern: '**/tabs.editorconfig' },
      { provideCompletionItems: () => tabEvents.map((event) => new vscode.CompletionItem(event)) },
    ),
  )
}
