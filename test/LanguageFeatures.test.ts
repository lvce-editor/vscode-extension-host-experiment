import assert from 'node:assert/strict'
import { test } from 'node:test'
import { snippetToText, toLvceCompletionItem, toLvceDiagnostic } from '../src/host/LanguageFeatures.ts'
import { TextDocument } from '../src/host/TextDocument.ts'
import * as Types from '../src/host/VscodeTypes.ts'

test('reduces snippets to their placeholder text', () => {
  assert.equal(snippetToText('${1:div}>$0</${1}>'), 'div></div>')
  assert.equal(snippetToText('display: $0;'), 'display: ;')
  assert.equal(snippetToText('${1|a,b|} \\$x'), 'a $x')
  assert.equal(snippetToText('plain'), 'plain')
})

test('converts completion items', () => {
  const document = new TextDocument(Types.Uri.file('/a.html'), 'html', 1, '<di')
  const item = new Types.CompletionItem('div', Types.CompletionItemKind.Property)
  item.insertText = new Types.SnippetString('div>$0</div>')
  item.range = new Types.Range(0, 1, 0, 3)
  assert.deepEqual(toLvceCompletionItem(document, item), {
    flags: 0,
    kind: 1,
    label: 'div',
    replacementRange: { endOffset: 3, startOffset: 1 },
    snippet: 'div></div>',
  })
})

test('converts diagnostics', () => {
  const diagnostic = new Types.Diagnostic(new Types.Range(1, 2, 1, 5), 'oops', Types.DiagnosticSeverity.Warning)
  diagnostic.source = 'ts'
  diagnostic.code = { target: Types.Uri.parse('https://example.com'), value: 123 }
  assert.deepEqual(toLvceDiagnostic(diagnostic), {
    code: 123,
    columnIndex: 2,
    endColumnIndex: 5,
    endRowIndex: 1,
    message: 'oops',
    rowIndex: 1,
    source: 'ts',
    type: 'warning',
  })
})
