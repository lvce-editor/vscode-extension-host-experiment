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

test('maps every VS Code completion kind to its Lvce Editor kind', () => {
  const document = new TextDocument(Types.Uri.file('/a.ts'), 'typescript', 1, '')
  const { CompletionItemKind } = Types
  const expected: [string, Types.CompletionItemKind | undefined, number][] = [
    ['Text', CompletionItemKind.Text, 2],
    ['Method', CompletionItemKind.Method, 3],
    ['Function', CompletionItemKind.Function, 3],
    ['Constructor', CompletionItemKind.Constructor, 3],
    ['Field', CompletionItemKind.Field, 8],
    ['Variable', CompletionItemKind.Variable, 4],
    ['Class', CompletionItemKind.Class, 9],
    ['Interface', CompletionItemKind.Interface, 10],
    ['Module', CompletionItemKind.Module, 11],
    ['Property', CompletionItemKind.Property, 1],
    ['Unit', CompletionItemKind.Unit, 2],
    ['Value', CompletionItemKind.Value, 2],
    ['Enum', CompletionItemKind.Enum, 12],
    ['Keyword', CompletionItemKind.Keyword, 5],
    ['Snippet', CompletionItemKind.Snippet, 2],
    ['Color', CompletionItemKind.Color, 2],
    ['File', CompletionItemKind.File, 7],
    ['Reference', CompletionItemKind.Reference, 2],
    ['Folder', CompletionItemKind.Folder, 6],
    ['EnumMember', CompletionItemKind.EnumMember, 13],
    ['Constant', CompletionItemKind.Constant, 14],
    ['Struct', CompletionItemKind.Struct, 15],
    ['Event', CompletionItemKind.Event, 2],
    ['Operator', CompletionItemKind.Operator, 2],
    ['TypeParameter', CompletionItemKind.TypeParameter, 2],
    ['missing kind', undefined, 1],
  ]
  for (const [name, kind, lvceKind] of expected) {
    const item = new Types.CompletionItem('item', kind)
    assert.equal(toLvceCompletionItem(document, item).kind, lvceKind, name)
  }
})
