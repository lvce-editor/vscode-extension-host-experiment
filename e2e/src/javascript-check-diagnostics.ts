import { expect } from 'playwright/test'
import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectHover, openFile, setCursor } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'javascript @ts-check diagnostics from the VS Code typescript extension',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'main.js': '// @ts-check\nconst count = 1\ncount = 2\n' },
    settings: { 'editor.diagnostics': true },
  },
  async run({ page }) {
    await openFile(page, 'main.js')
    await expect(page.locator('.Diagnostic.DiagnosticError')).toHaveCount(1, { timeout: 60_000 })
    await setCursor(page, 2, 2)
    await expectHover(page, "Cannot assign to 'count'")
  },
}
