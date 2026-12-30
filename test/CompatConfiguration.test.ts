import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createConfiguration, createConfigurationModel } from '../packages/vscode-compat-worker/src/Configuration.ts'
import {
  createExtensionSnapshot,
  getActivationEvents,
  getLanguageId,
} from '../packages/vscode-compat-worker/src/Manifests.ts'
import { localizeManifest } from '../packages/vscode-ext-host/src/Extensions.ts'

test('nests settings and separates language overrides', () => {
  const model = createConfigurationModel({ '[css][less]': { 'editor.tabSize': 4 }, 'a.b.c': 1, 'a.d': 2 })
  assert.deepEqual(model.contents.a, { b: { c: 1 }, d: 2 })
  assert.deepEqual(model.overrides, [
    { contents: { editor: { tabSize: 4 } }, identifiers: ['css', 'less'], keys: ['editor.tabSize'] },
  ])
})

test('uses the defaults of the manifests and puts user settings on their own level', () => {
  const manifest = {
    contributes: {
      configuration: [
        { properties: { 'x.enable': { type: 'boolean' }, 'x.mode': { default: 'on', type: 'string' } } },
        { properties: { 'x.list': { type: ['array', 'null'] } } },
      ],
    },
  }
  const { defaults, userLocal } = createConfiguration([manifest], { 'x.mode': 'off' })
  assert.deepEqual(defaults.contents.x, { enable: false, list: [], mode: 'on' })
  assert.deepEqual(userLocal.contents, { x: { mode: 'off' } })
})

test('derives activation events from contributions', () => {
  const contributes = {
    commands: [{ command: 'x.run' }],
    languages: [{ configuration: './x.json', id: 'x' }, { id: 'y' }],
  }
  assert.deepEqual(getActivationEvents({ activationEvents: ['onLanguage'], contributes, main: './main.js' }), [
    'onLanguage',
    'onLanguage:x',
    'onCommand:x.run',
  ])
  assert.deepEqual(getActivationEvents({ contributes }), [])
})

test('describes installed extensions for the host', () => {
  const manifest = { activationEvents: ['*'], main: './main.js', name: 'Demo', publisher: 'Test', version: '1.0.0' }
  const snapshot = createExtensionSnapshot([{ manifest, path: '/x' }], (path) => ({ path, scheme: 'file' }))
  assert.deepEqual(snapshot.activationEvents, { 'test.demo': ['*'] })
  assert.deepEqual(snapshot.myExtensions, [{ _lower: 'test.demo', value: 'Test.Demo' }])
})

test('finds the language of a file', () => {
  const languages = [
    { extensions: ['.json'], id: 'json' },
    { filenames: ['composer.lock'], id: 'jsonc' },
  ]
  const extensions = [{ manifest: { contributes: { languages } }, path: '/x' }]
  assert.equal(getLanguageId(extensions, '/w/a.json'), 'json')
  assert.equal(getLanguageId(extensions, '/w/composer.lock'), 'jsonc')
  assert.equal(getLanguageId(extensions, '/w/a.unknown'), 'plaintext')
})

test('replaces translated strings of a manifest', () => {
  const messages = { a: 'Text', b: { comment: [], message: 'More' } }
  assert.deepEqual(localizeManifest({ x: '%a%', y: ['%b%', '%missing%', 'plain'] }, messages), {
    x: 'Text',
    y: ['More', '%missing%', 'plain'],
  })
})
