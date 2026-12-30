import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createBaseContributions } from '../packages/vscode-compat-bridge/src/Config.ts'
import { createManifest } from '../packages/vscode-compat-bridge/src/Manifest.ts'
import {
  compatExtensionId,
  getVsixFileName,
  lvce,
  parseHostKind,
  vscode,
  vscodeHostExtensions,
} from '../scripts/Config.ts'
import { getUnpinnedFiles } from '../scripts/pruneDownloads.ts'

test('selects the shim unless the vscode host is requested', () => {
  assert.equal(parseHostKind([]), 'shim')
  assert.equal(parseHostKind(['css', '--host=vscode']), 'vscode')
  assert.throws(() => parseHostKind(['--host=other']), /Unknown extension host "other"/)
})

test('declares the compat worker as a web worker and the host as a node process', () => {
  const manifest = createManifest(compatExtensionId, createBaseContributions([]))
  assert.deepEqual(
    manifest.rpc.map(({ id, type, url }) => [id, type, url]),
    [
      ['vscode-compat.worker', 'web-worker-2', 'dist/compatWorkerMain.js'],
      ['vscode-compat.host', 'node-process', 'node/launcherMain.js'],
      ['vscode-compat.services', 'node-process', 'node/servicesMain.js'],
    ],
  )
  assert.equal(manifest.isolated, true)
})

test('activates for every language it has providers for', () => {
  const { activation, completionProviders, diagnosticProviders, formattingProviders, hoverProviders } = createManifest(
    compatExtensionId,
    createBaseContributions([]),
  )
  const kinds = {
    onCompletion: completionProviders,
    onDiagnostic: diagnosticProviders,
    onFormatting: formattingProviders,
    onHover: hoverProviders,
  }
  for (const [event, providers] of Object.entries(kinds)) {
    assert.ok(providers.length > 0)
    for (const { languageId } of providers) {
      assert.ok(activation.includes(`${event}:${languageId}`), `${event}:${languageId}`)
    }
  }
})

test('pins every download', () => {
  assert.match(vscode.commit, /^[0-9a-f]{40}$/)
  for (const { id, sha256, version } of vscodeHostExtensions) {
    assert.match(sha256, /^[0-9a-f]{64}$/, id)
    assert.match(version, /^\d+\.\d+\.\d+$/, id)
  }
})

test('keeps only pinned files in the download cache', () => {
  const pinned = [lvce.assetName, ...vscodeHostExtensions.map(getVsixFileName)]
  assert.deepEqual(getUnpinnedFiles([...pinned, 'dbaeumer.vscode-eslint-0.0.1.vsix']), [
    'dbaeumer.vscode-eslint-0.0.1.vsix',
  ])
})
