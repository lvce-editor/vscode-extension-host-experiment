import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createConfiguration } from '../../packages/vscode-compat-worker/src/Configuration.ts'
import { collapseBlock, toEditorLocation } from '../../packages/vscode-compat-worker/src/Editor.ts'
import { createTextModel } from '../../packages/vscode-compat-worker/src/TextModel.ts'

test('opens a block at its start', () => {
  const model = createTextModel('a\n.b {\n}\n')
  const range = { endColumn: 2, endLineNumber: 3, startColumn: 2, startLineNumber: 2 }
  const location = toEditorLocation('file:///a.css', range, model)
  assert.equal(location.startOffset, 3)
  assert.equal(location.endOffset, 8)
  assert.deepEqual(collapseBlock(location), {
    endColumnIndex: 1,
    endOffset: 3,
    endRowIndex: 1,
    startColumnIndex: 1,
    startOffset: 3,
    startRowIndex: 1,
    uri: 'file:///a.css',
  })
  const name = toEditorLocation('file:///a.css', { ...range, endColumn: 3, endLineNumber: 2 }, model)
  assert.equal(collapseBlock(name), name)
})

test('has the settings of the editor that extensions read without a fallback', () => {
  const { defaults } = createConfiguration([], {})
  assert.deepEqual(defaults.contents.editor.rulers, [])
  assert.equal(defaults.contents.editor.wordWrapColumn, 80)
})
