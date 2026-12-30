import assert from 'node:assert/strict'
import { test } from 'node:test'
import { decodeEntities, getFilter, toLvceCompletionItem } from '../packages/vscode-compat-worker/src/Convert.ts'
import { detectIndentation, indentSnippet } from '../packages/vscode-compat-worker/src/Indentation.ts'
import {
  createSnippetVariables,
  getSnippetCompletions,
  getSnippets,
  getTypedLength,
} from '../packages/vscode-compat-worker/src/Snippets.ts'
import { createTextModel } from '../packages/vscode-compat-worker/src/TextModel.ts'
import { snippetToText } from '../src/host/SnippetText.ts'

const createDocument = (text: string, languageId = 'javascript') => ({
  components: { path: '/workspace/src/a.b.js', scheme: 'file' } as any,
  languageId,
  model: createTextModel(text),
})

const complete = (text: string, prefixes: readonly string[], body: string) => {
  const document = createDocument(text)
  const lineNumber = document.model.lines.length
  const position = { column: document.model.lines[lineNumber - 1].length + 1, lineNumber }
  const snippet = { body, description: 'A snippet', languageIds: ['javascript'], prefixes }
  return getSnippetCompletions([snippet], document, position, '/workspace')
}

test('reduces a snippet to its text', () => {
  const cases = {
    'const ${1:name} = $1$0': 'const name = name',
    '${1|a,b|}': 'a',
    '${1:a_b} ${1/(.*)/${1:/pascalcase}/}': 'a_b AB',
    '\\$a \\} \\\\': '$a } \\',
    '\\begin{$1}\n\\end{$1}': '\\begin{}\n\\end{}',
    '${TM_FILENAME_BASE}': 'a.b',
    '${UNKNOWN:default}': 'default',
  }
  for (const [snippet, text] of Object.entries(cases)) {
    assert.equal(snippetToText(snippet, { TM_FILENAME_BASE: 'a.b' }), text)
  }
})

test('puts snippets first that match more of the text', () => {
  const labels = complete('random-f', ['for', 'random-float', 'random-int'], '').map(({ label }) => label)
  assert.deepEqual(labels, ['random-float', 'for'])
})

test('sets the variables of snippets', () => {
  const variables = createSnippetVariables(
    createDocument('one\ntwo'),
    { column: 1, lineNumber: 2 },
    '/workspace',
    new Date(2026, 0, 2, 3, 4, 5),
  )
  assert.equal(variables.TM_FILENAME, 'a.b.js')
  assert.equal(variables.TM_FILENAME_BASE, 'a.b')
  assert.equal(variables.TM_CURRENT_LINE, 'two')
  assert.equal(variables.RELATIVE_FILEPATH, 'src/a.b.js')
  assert.equal(`${variables.CURRENT_YEAR}-${variables.CURRENT_MONTH}-${variables.CURRENT_DATE}`, '2026-01-02')
})

test('finds the part of a prefix that was typed', () => {
  assert.equal(getTypedLength('  rf', 'rfc'), 2)
  assert.equal(getTypedLength('!', '!'), 1)
  assert.equal(getTypedLength('Auth::ch', 'Auth::check'), 8)
  assert.equal(getTypedLength('perf', 'rfc'), 0)
})

test('offers snippets of the language', () => {
  const extensions = [
    {
      manifest: {},
      path: '/x',
      snippets: [
        { body: 'a', languageIds: ['css'], prefixes: ['a'] },
        { body: 'b', languageIds: [], prefixes: ['b'] },
      ],
    },
  ] as any
  assert.deepEqual(
    getSnippets(extensions, 'javascript').map(({ body }) => body),
    ['b'],
  )
})

test('completes a snippet and replaces what was typed', () => {
  assert.deepEqual(complete('a = Auth::ch', ['Auth::check'], 'Auth::check()'), [
    {
      detail: 'A snippet',
      filterPrefix: 'Auth::',
      flags: 0,
      kind: 3,
      label: 'Auth::check',
      replacementRange: { endOffset: 12, startOffset: 4 },
      snippet: 'Auth::check()',
    },
  ])
  assert.deepEqual(complete('word', ['other'], ''), [])
})

test('indents snippets like the file', () => {
  const [item] = complete('if (a) {\n    b()\n}\n    f', ['for'], 'for {\n\t$0\n}')
  assert.equal(item.snippet, 'for {\n        \n    }')
})

test('detects the indentation of a file', () => {
  const detect = (text: string) => detectIndentation(text.split('\n'))
  assert.deepEqual(detect('a\nb'), { insertSpaces: true, tabSize: 2 })
  assert.deepEqual(detect('a\n    b\n        c\n    d\ne'), { insertSpaces: true, tabSize: 4 })
  assert.deepEqual(detect('a\n  b\n    c\n\n  d'), { insertSpaces: true, tabSize: 2 })
  assert.deepEqual(detect('a\n\tb\n\t\tc'), { insertSpaces: false, tabSize: 2 })
  assert.equal(indentSnippet('a\n\tb', '\tx', { insertSpaces: false, tabSize: 2 }), 'a\n\t\tb')
})

test('describes the text that a completion is compared with', () => {
  assert.deepEqual(getFilter('Auth::ch', 8, 'php'), { filterPrefix: 'Auth::' })
  assert.deepEqual(getFilter('a.foo-ba', 2, 'css'), { filterSkip: 4 })
  assert.deepEqual(getFilter('class=>', 7, 'python'), { filterPrefix: 'class=>' })
  assert.deepEqual(getFilter('    """', 7, 'python'), { filterPrefix: '"""' })
  assert.deepEqual(getFilter('"a.b', 3, 'json'), { filterSkip: 0 })
})

test('decodes entities in the text of a hover, but not in code', () => {
  assert.equal(decodeEntities('a&nbsp;&lt;b&gt; &#42; &unknown;'), 'a <b> * &unknown;')
  assert.equal(decodeEntities('`&lt;` &amp;lt;\n```html\n&lt;\n```'), '`&lt;` &lt;\n```html\n&lt;\n```')
})

test('converts the filter of a completion', () => {
  const line = { endLineNumber: 1, startLineNumber: 1 }
  const defaultRange = { ...line, endColumn: 4, startColumn: 3 }
  const item = { a: 'length', b: 3, f: '.length' }
  const document = createDocument('a.l')
  const converted = toLvceCompletionItem(item, defaultRange, document, { column: 4, lineNumber: 1 })
  assert.equal(converted.filterText, '.length')
  assert.deepEqual(converted.replacementRange, { endOffset: 3, startOffset: 2 })
})
