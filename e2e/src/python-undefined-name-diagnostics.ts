import { expect } from 'playwright/test'
import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectHover, openFile, setCursor } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'python undefined name diagnostics from ms-pyright.pyright',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'main.py': 'print(undefined_name)\n' },
    settings: { 'editor.diagnostics': true },
  },
  async run({ page }) {
    await openFile(page, 'main.py')
    await expect(page.locator('.Diagnostic.DiagnosticError')).toHaveCount(1, { timeout: 60_000 })
    await setCursor(page, 0, 8)
    await expectHover(page, '"undefined_name" is not defined')
  },
}
