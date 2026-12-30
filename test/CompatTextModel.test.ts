import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  createTextModel,
  getModelText,
  getTextChange,
  mapOffset,
  offsetAt,
  positionAt,
} from '../packages/vscode-compat-worker/src/TextModel.ts'

const applyChange = (before: string, after: string): string => {
  const model = createTextModel(before)
  const change = getTextChange(model, createTextModel(after))
  if (!change) {
    return before
  }
  const text = getModelText(model)
  // The host uses the range, language clients can use the offset: both must agree.
  const { endColumn, endLineNumber, startColumn, startLineNumber } = change.range
  assert.equal(offsetAt(model, { column: startColumn, lineNumber: startLineNumber }), change.rangeOffset)
  assert.equal(
    offsetAt(model, { column: endColumn, lineNumber: endLineNumber }),
    change.rangeOffset + change.rangeLength,
  )
  return text.slice(0, change.rangeOffset) + change.text + text.slice(change.rangeOffset + change.rangeLength)
}

test('converts between offsets and one-based positions', () => {
  for (const text of ['a\nbc\n\nd', 'a\r\nbc\r\n\r\nd']) {
    const model = createTextModel(text)
    const offset = text.indexOf('c')
    assert.deepEqual(positionAt(model, offset), { column: 2, lineNumber: 2 })
    assert.equal(offsetAt(model, { column: 2, lineNumber: 2 }), offset)
    assert.equal(offsetAt(model, positionAt(model, text.length)), text.length)
  }
})

test('describes an insertion with the smallest change', () => {
  const change = getTextChange(createTextModel('ab\ncd'), createTextModel('ab\ncxd'))
  assert.deepEqual(change, {
    range: { endColumn: 2, endLineNumber: 2, startColumn: 2, startLineNumber: 2 },
    rangeLength: 0,
    rangeOffset: 4,
    text: 'x',
  })
})

test('changes turn the old text into the new one', () => {
  const texts = ['', 'a', 'aa', 'aaa', 'a\nb', 'a\nb\nb', 'x\ny', 'one two', 'two one', '\n\n', 'a👍b', 'a👎b', '👍👍']
  for (const before of texts) {
    for (const after of texts) {
      assert.equal(applyChange(before, after), after, JSON.stringify([before, after]))
    }
  }
})

test('has no change for equal texts', () => {
  assert.equal(getTextChange(createTextModel('a\nb'), createTextModel('a\nb')), undefined)
})

test('does not cut a surrogate pair', () => {
  const change = getTextChange(createTextModel('👍'), createTextModel('👎'))
  assert.equal(change?.text, '👎')
})

test('moves an offset with the text around it', () => {
  const before = createTextModel('foo.b')
  // Text typed behind the position does not move it.
  assert.equal(mapOffset(before, createTextModel('foo.bar'), 5), 5)
  assert.equal(mapOffset(before, createTextModel('x foo.b'), 5), 7)
  assert.equal(mapOffset(before, before, 2), 2)
})
