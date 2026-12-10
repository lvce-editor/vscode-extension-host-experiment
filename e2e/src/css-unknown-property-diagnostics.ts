import { expect } from 'playwright/test'
import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectHover, openFile, setCursor } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'css unknown property warnings from the VS Code css extension',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'style.css': 'h1 {\n  colr: red;\n}\n' },
    settings: { 'editor.diagnostics': true },
  },
  async run({ page }) {
    await openFile(page, 'style.css')
    await expect(page.locator('.Diagnostic.DiagnosticWarning')).toHaveCount(1, { timeout: 60_000 })
    await setCursor(page, 1, 3)
    await expectHover(page, "Unknown property: 'colr'")
  },
}
