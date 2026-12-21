import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  completionLanguages,
  contributedLanguages,
  diagnosticLanguages,
  hoverLanguages,
} from '../src/bridge/Languages.ts'
import { webviewFileExtension } from '../src/host/Webviews.ts'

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
    'onCommand:vscodeExtensionHost.runCommand',
    'onCommand:vscodeExtensionHost.openView',
    'onWebView:vscode-extension-host.webview',
  ]
  assert.deepEqual([...new Set(manifest.activation)].sort(), [...new Set(expected)].sort())
})

test('extension.json declares the webview for VS Code webview panels', () => {
  const [webView] = manifest.webViews
  assert.equal(manifest.webViews.length, 1)
  assert.equal(webView.id, 'vscode-extension-host.webview')
  assert.deepEqual(webView.selector, [webviewFileExtension])
  const rpc = manifest.rpc.find((item: { id: string }) => item.id === webView.rpc)
  assert.equal(rpc?.type, 'web-worker-2')
  assert.equal(rpc?.url, 'dist/webviewWorkerMain.js')
  assert.deepEqual(manifest.commands, [
    { id: 'vscodeExtensionHost.runCommand', label: 'VS Code Extension Host: Run Command' },
    { id: 'vscodeExtensionHost.openView', label: 'VS Code Extension Host: Open View' },
  ])
})
