import { expect } from 'playwright/test'
import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectHover, openFile, setCursor } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'json comment diagnostics from the VS Code json extension',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'data.json': '{\n  // not allowed in json\n  "a": 1\n}\n' },
    settings: { 'editor.diagnostics': true },
  },
  async run({ page }) {
    await openFile(page, 'data.json')
    await expect(page.locator('.Diagnostic.DiagnosticError')).toHaveCount(1, { timeout: 60_000 })
    await setCursor(page, 1, 5)
    await expectHover(page, 'Comments are not permitted in JSON.')
  },
}
