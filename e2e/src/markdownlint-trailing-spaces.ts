import { expect } from 'playwright/test'
import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'markdown trailing space warnings from DavidAnson.vscode-markdownlint',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'README.md': '# Title\n\nSome text \n' },
    settings: { 'editor.diagnostics': true },
  },
  async run({ page }) {
    await openFile(page, 'README.md')
    await expect(page.locator('.Diagnostic.DiagnosticWarning')).toHaveCount(1, { timeout: 60_000 })
  },
}
