import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ExtensionHost } from '../src/host/ExtensionHost.ts'

test('vscode.executeDocumentSymbolProvider returns the symbols of matching providers', async () => {
  const host = new ExtensionHost({ extensionsPath: '/nonexistent' })
  const { commands, languages, Uri } = host.vscode
  languages.registerDocumentSymbolProvider('typescriptreact', {
    provideDocumentSymbols: () => [{ name: 'App' }],
  })
  languages.registerDocumentSymbolProvider('typescriptreact', {
    provideDocumentSymbols: () => {
      throw new Error('provider failed')
    },
  })
  languages.registerDocumentSymbolProvider('css', {
    provideDocumentSymbols: () => [{ name: 'body' }],
  })
  const uri = 'file:///workspace/App.tsx'
  host.openDocument(uri, 'typescriptreact', 'export const App = 1\n')
  assert.deepEqual(await commands.executeCommand('vscode.executeDocumentSymbolProvider', Uri.parse(uri)), [
    { name: 'App' },
  ])
  assert.deepEqual(
    await commands.executeCommand('vscode.executeDocumentSymbolProvider', Uri.parse('file:///workspace/closed.tsx')),
    [],
  )
  assert.deepEqual([...host.missingApi], [])
  await host.dispose()
})
