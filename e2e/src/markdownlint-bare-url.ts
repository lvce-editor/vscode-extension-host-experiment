import { expect } from 'playwright/test'
import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectHover, openFile, setCursor } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'markdown bare url warnings from DavidAnson.vscode-markdownlint',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'README.md': '# Title\n\nSee https://example.com for details.\n' },
    settings: { 'editor.diagnostics': true },
  },
  async run({ page }) {
    await openFile(page, 'README.md')
    await expect(page.locator('.Diagnostic.DiagnosticWarning')).toHaveCount(1, { timeout: 60_000 })
    await setCursor(page, 2, 8)
    await expectHover(page, 'MD034')
  },
}
