import { expect } from 'playwright/test'
import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'yaml diagnostics from redhat.vscode-yaml',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'config.yaml': 'name: one\nname: two\n' },
    settings: { 'editor.diagnostics': true },
  },
  async run({ page }) {
    await openFile(page, 'config.yaml')
    await expect(page.locator('.Diagnostic.DiagnosticError')).toHaveCount(1, { timeout: 60_000 })
  },
}
