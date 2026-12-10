import { expect } from 'playwright/test'
import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'typescript diagnostics from the VS Code typescript extension',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'main.ts': 'export const count: number = "one"\n' },
    settings: { 'editor.diagnostics': true },
  },
  async run({ page }) {
    await openFile(page, 'main.ts')
    await expect(page.locator('.Diagnostic.DiagnosticError')).toHaveCount(1, { timeout: 60_000 })
  },
}
