import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getActivationEvents } from '../src/host/ExtensionHost.ts'

test('contributed languages and commands imply activation events', () => {
  const packageJSON = {
    activationEvents: ['onLanguage:cargoLock'],
    contributes: {
      commands: [{ command: 'toml.syntaxTree', title: 'Show syntax tree' }],
      languages: [{ extensions: ['.toml'], id: 'toml' }],
    },
  }
  assert.deepEqual(getActivationEvents({ packageJSON }), [
    'onLanguage:cargoLock',
    'onLanguage:toml',
    'onCommand:toml.syntaxTree',
  ])
})

test('extensions without activation events have none', () => {
  assert.deepEqual(getActivationEvents({ packageJSON: {} }), [])
})
