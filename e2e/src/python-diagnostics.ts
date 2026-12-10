import { expect } from 'playwright/test'
import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'python diagnostics from ms-pyright.pyright',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'main.py': 'count: int = "one"\n' },
    settings: { 'editor.diagnostics': true },
  },
  async run({ page }) {
    await openFile(page, 'main.py')
    await expect(page.locator('.Diagnostic.DiagnosticError')).toHaveCount(1, { timeout: 60_000 })
  },
}
