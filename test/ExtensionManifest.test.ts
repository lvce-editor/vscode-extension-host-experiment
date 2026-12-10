import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  completionLanguages,
  contributedLanguages,
  diagnosticLanguages,
  hoverLanguages,
} from '../src/bridge/Languages.ts'

const manifest = JSON.parse(readFileSync(new URL('../extension/extension.json', import.meta.url), 'utf8'))

const getLanguageIds = (providers: readonly { id: string; languageId: string }[], method: string): string[] => {
  for (const provider of providers) {
    assert.equal(provider.id, `vscode-extension-host.${method}.${provider.languageId}`)
  }
  return providers.map((provider) => provider.languageId)
}

test('extension.json declares the providers that the bridge registers', () => {
  assert.deepEqual(getLanguageIds(manifest.completionProviders, 'provideCompletions'), completionLanguages)
  assert.deepEqual(getLanguageIds(manifest.diagnosticProviders, 'provideDiagnostics'), diagnosticLanguages)
  assert.deepEqual(getLanguageIds(manifest.hoverProviders, 'provideHover'), hoverLanguages)
  assert.deepEqual(manifest.languages, contributedLanguages)
})

test('extension.json activates the bridge for every provider', () => {
  const expected = [
    ...completionLanguages.map((id) => `onCompletion:${id}`),
    ...diagnosticLanguages.map((id) => `onDiagnostic:${id}`),
    ...hoverLanguages.map((id) => `onHover:${id}`),
    ...[...completionLanguages, ...diagnosticLanguages, ...hoverLanguages].map((id) => `onLanguage:${id}`),
  ]
  assert.deepEqual([...new Set(manifest.activation)].sort(), [...new Set(expected)].sort())
})
