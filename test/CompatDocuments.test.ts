import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Documents } from '../packages/vscode-compat-worker/src/Documents.ts'

type Call = readonly [method: string, ...args: any[]]

const createHost = (calls: Call[]) => {
  const record = (): any =>
    new Proxy(
      {},
      {
        get:
          (_target, method) =>
          (...args: any[]) =>
            calls.push([String(method), ...args]),
      },
    )
  return { documents: record(), documentsAndEditors: record(), editors: record(), editorTabs: record() }
}

const setup = () => {
  const calls: Call[] = []
  const parseUri = (uri: string) => ({ path: uri.slice('file://'.length), scheme: 'file' })
  return { calls, documents: new Documents({ host: createHost(calls), parseUri }) }
}

const a = (text: string) => ({ languageId: 'css', text, uri: 'file:///a.css' })
const b = (text: string) => ({ languageId: 'css', text, uri: 'file:///b.css' })
const getMethods = (calls: readonly Call[]) => calls.map(([method]) => method)

test('opens a document with its tab and editor before anything else', () => {
  const { calls, documents } = setup()
  const document = documents.sync(a('h1 {}\n'))
  assert.equal(document.version, 1)
  assert.deepEqual(getMethods(calls), ['$acceptEditorTabModel', '$acceptDocumentsAndEditorsDelta'])
  const [, [group]] = calls[0]
  assert.deepEqual(
    group.tabs.map((tab: any) => [tab.label, tab.isActive]),
    [['a.css', true]],
  )
  const [, delta] = calls[1]
  assert.deepEqual(delta.addedDocuments[0].lines, ['h1 {}', ''])
  assert.equal(delta.addedDocuments[0].versionId, 1)
  assert.equal(delta.newActiveEditor, delta.addedEditors[0].id)
})

test('increases the version by one for each changed text only', () => {
  const { calls, documents } = setup()
  documents.sync(a('h1'))
  calls.length = 0
  assert.equal(documents.sync(a('h1')).version, 1)
  assert.equal(calls.length, 0)
  assert.equal(documents.sync(a('h1 ')).version, 2)
  assert.equal(documents.sync(a('h1 {')).version, 3)
  assert.equal(documents.sync(a('h1 {')).version, 3)
  assert.deepEqual(getMethods(calls), ['$acceptModelChanged', '$acceptModelChanged'])
  assert.deepEqual(
    calls.map(([, , event]) => [event.versionId, event.changes[0].text]),
    [
      [2, ' '],
      [3, '{'],
    ],
  )
})

test('reports a changed end-of-line sequence', () => {
  const { calls, documents } = setup()
  documents.sync(a('a\nb'))
  calls.length = 0
  documents.sync(a('a\r\nb'))
  const [, , event] = calls[0]
  assert.equal(event.eol, '\r\n')
  assert.equal(event.isEolChange, true)
})

test('sends every change before the call returns', () => {
  const { calls, documents } = setup()
  documents.sync(a(''))
  for (let i = 1; i <= 20; i++) {
    const { version } = documents.sync(a('x'.repeat(i)))
    // A request that is sent now is behind the change it depends on.
    assert.equal(calls.at(-1)?.[0], '$acceptModelChanged')
    assert.equal(calls.at(-1)?.[2].versionId, version)
    assert.equal(version, i + 1)
  }
})

test('marks a document as clean when it is saved', () => {
  const { calls, documents } = setup()
  documents.sync(a('h1'))
  assert.equal(documents.sync(a('h1 ')).isDirty, true)
  documents.save('file:///a.css')
  assert.equal(calls.at(-1)?.[0], '$acceptModelSaved')
  assert.equal(documents.get('file:///a.css')?.isDirty, false)
  // Files that no editor has open.
  calls.length = 0
  documents.save('file:///other.css')
  assert.equal(calls.length, 0)
})

test('closes documents whose editor is gone', () => {
  const { calls, documents } = setup()
  documents.sync(a('a'))
  documents.sync(b('b'))
  calls.length = 0
  assert.deepEqual(documents.retain(['file:///b.css', 'file:///never-requested.css']), ['file:///a.css'])
  assert.equal(documents.get('file:///a.css'), undefined)
  assert.deepEqual(getMethods(calls), ['$acceptTabOperation', '$acceptDocumentsAndEditorsDelta'])
  assert.deepEqual(calls[1][1], { removedDocuments: [{ path: '/a.css', scheme: 'file' }] })
})

test('removes the active editor together with its document', () => {
  const { calls, documents } = setup()
  documents.sync(a('a'))
  documents.close('file:///a.css')
  const delta = calls.at(-1)![1]
  assert.equal(delta.newActiveEditor, null)
  assert.equal(delta.removedEditors.length, 1)
  assert.equal(delta.removedDocuments.length, 1)
})

test('starts again with version 1 when a closed file is opened', () => {
  const { documents } = setup()
  documents.sync(a('a'))
  documents.sync(a('ab'))
  documents.close('file:///a.css')
  assert.equal(documents.sync(a('ab')).version, 1)
})

test('keeps documents that an extension opened, and gives them an editor later', () => {
  const { calls, documents } = setup()
  documents.openInBackground(a('a'))
  assert.deepEqual(getMethods(calls), ['$acceptDocumentsAndEditorsDelta'])
  assert.deepEqual(documents.retain([]), [])
  calls.length = 0
  const document = documents.sync(a('ab'))
  assert.equal(document.version, 2)
  assert.equal(document.hasEditor, true)
  assert.deepEqual(getMethods(calls), [
    '$acceptModelChanged',
    '$acceptEditorTabModel',
    '$acceptDocumentsAndEditorsDelta',
  ])
})

test('switches the active editor', () => {
  const { calls, documents } = setup()
  documents.sync(a('a'))
  documents.sync(b('b'))
  calls.length = 0
  documents.setActive('file:///a.css')
  const delta = calls.at(-1)![1]
  assert.equal(delta.newActiveEditor, delta.addedEditors[0].id)
  assert.equal(delta.removedEditors.length, 1)
  calls.length = 0
  documents.setActive('file:///a.css')
  assert.equal(calls.length, 0)
})

test('sends the tab list once and then each tab that opens, changes or closes', () => {
  const { calls, documents } = setup()
  const getOperations = () =>
    calls
      .splice(0)
      .filter(([method]) => method.startsWith('$acceptTab') || method === '$acceptEditorTabModel')
      .map(([method, value]) =>
        method === '$acceptTabOperation'
          ? [['open', 'close', 'update'][value.kind], value.index, value.tabDto.label, value.tabDto.isActive]
          : [method, value[0].tabs.length],
      )
  documents.sendTabs()
  assert.deepEqual(getOperations(), [['$acceptEditorTabModel', 0]])
  // A new list would not fire onDidChangeTabs in the host.
  documents.openInBackground(a('a'))
  documents.sync(b('b'))
  assert.deepEqual(getOperations(), [['open', 0, 'b.css', true]])
  documents.sync(a('a'))
  assert.deepEqual(getOperations(), [['open', 0, 'a.css', true]])
  documents.setActive('file:///b.css')
  assert.deepEqual(getOperations(), [['update', 1, 'b.css', true]])
  documents.close('file:///a.css')
  assert.deepEqual(getOperations(), [['close', 0, 'a.css', false]])
  documents.close('file:///b.css')
  assert.deepEqual(getOperations(), [['close', 0, 'b.css', true]])
})
