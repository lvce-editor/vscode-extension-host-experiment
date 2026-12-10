import { expect } from 'playwright/test'
import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectHover, openFile, setCursor } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'jsonc diagnostics from the VS Code json extension',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'settings.jsonc': '{\n  // comments are allowed in jsonc\n  "a": 1\n  "b": 2\n}\n' },
    settings: { 'editor.diagnostics': true },
  },
  async run({ page }) {
    await openFile(page, 'settings.jsonc')
    await expect(page.locator('.Diagnostic.DiagnosticError')).toHaveCount(1, { timeout: 60_000 })
    await setCursor(page, 3, 3)
    await expectHover(page, 'Expected comma')
  },
}
