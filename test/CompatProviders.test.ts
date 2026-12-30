import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Markers } from '../packages/vscode-compat-worker/src/Markers.ts'
import { type Provider, Providers } from '../packages/vscode-compat-worker/src/Providers.ts'
import { scoreSelector } from '../packages/vscode-compat-worker/src/Selector.ts'

const document = { components: { path: '/workspace/src/a.css', scheme: 'file' }, languageId: 'css' }

const createProvider = (handle: number, selector: Provider['selector']): Provider => {
  return { handle, kind: 'completion', selector, triggerCharacters: [] }
}

test('scores selectors like VS Code', () => {
  assert.equal(scoreSelector([{ language: 'css' }], document), 10)
  assert.equal(scoreSelector([{ language: '*' }], document), 5)
  assert.equal(scoreSelector([{ language: 'html' }], document), 0)
  assert.equal(scoreSelector([{ language: 'css', scheme: 'untitled' }], document), 0)
  assert.equal(scoreSelector([{ pattern: '**/*.css' }], document), 10)
  assert.equal(scoreSelector([{ pattern: { base: '/workspace', pattern: 'src/*.css' } }], document), 10)
  assert.equal(scoreSelector([{ pattern: { base: '/other', pattern: '**/*.css' } }], document), 0)
  assert.equal(scoreSelector([{ language: 'css', notebookType: 'jupyter' }], document), 0)
})

test('groups providers by how specific they are', () => {
  const providers = new Providers()
  providers.register(createProvider(1, [{ language: '*' }]))
  providers.register(createProvider(2, [{ language: 'css' }]))
  providers.register(createProvider(3, [{ language: 'html' }]))
  providers.register(createProvider(4, [{ language: 'css' }]))
  const getHandles = () => providers.getGroups('completion', document).map((group) => group.map(({ handle }) => handle))
  assert.deepEqual(getHandles(), [[4, 2], [1]])
  providers.unregister(4)
  assert.deepEqual(getHandles(), [[2], [1]])
  assert.deepEqual(providers.getGroups('hover', document), [])
})

test('waits for providers that are registered late', async () => {
  const providers = new Providers()
  const waiting = providers.waitFor(['completion'], document, { quietTime: 5, timeout: 5000 })
  providers.register(createProvider(1, [{ language: 'html' }]))
  setTimeout(() => providers.register(createProvider(2, [{ language: 'css' }])), 20)
  await waiting
  assert.equal(providers.getGroups('completion', document).length, 1)
})

test('stops waiting for providers that never come', async () => {
  await new Providers().waitFor(['completion'], document, { quietTime: 5, timeout: 10 })
})

test('merges the diagnostics of all collections of a file', () => {
  const markers = new Markers()
  const changed: string[] = []
  const removeListener = markers.onChange((uri) => changed.push(uri))
  const marker = (message: string) => ({
    endColumn: 2,
    endLineNumber: 1,
    message,
    severity: 8,
    startColumn: 1,
    startLineNumber: 1,
  })
  assert.equal(markers.hasPublished('a'), false)
  markers.change('eslint', [['a', [marker('one')]]])
  markers.change('typescript', [
    ['a', [marker('two')]],
    ['b', undefined],
  ])
  assert.deepEqual(
    markers.get('a').map(({ message }) => message),
    ['one', 'two'],
  )
  assert.equal(markers.hasPublished('b'), true)
  markers.clear('eslint')
  assert.deepEqual(
    markers.get('a').map(({ message }) => message),
    ['two'],
  )
  assert.deepEqual(changed, ['a', 'a', 'b', 'a'])
  removeListener()
  markers.clear('typescript')
  assert.equal(changed.length, 4)
})
