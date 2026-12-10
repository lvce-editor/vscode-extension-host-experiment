import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TextDocument } from '../src/host/TextDocument.ts'
import { Position, Range, Uri } from '../src/host/VscodeTypes.ts'

const create = (text: string) => new TextDocument(Uri.file('/test/a.ts'), 'typescript', 1, text)

test('converts between offsets and positions', () => {
  const document = create('ab\ncd\r\nef')
  assert.equal(document.lineCount, 3)
  assert.deepEqual(document.positionAt(4), new Position(1, 1))
  assert.equal(document.offsetAt(new Position(2, 1)), 8)
  assert.equal(document.offsetAt(new Position(1, 10)), 5)
  assert.deepEqual(document.positionAt(100), new Position(2, 2))
})

test('returns line information without line breaks', () => {
  const document = create('  first\r\nsecond')
  const line = document.lineAt(0)
  assert.equal(line.text, '  first')
  assert.equal(line.firstNonWhitespaceCharacterIndex, 2)
  assert.equal(line.isEmptyOrWhitespace, false)
})

test('gets text in a range and word ranges', () => {
  const document = create('const message = 1')
  assert.equal(document.getText(new Range(0, 6, 0, 13)), 'message')
  const word = document.getWordRangeAtPosition(new Position(0, 8))
  assert.ok(word)
  assert.equal(document.getText(word), 'message')
})
