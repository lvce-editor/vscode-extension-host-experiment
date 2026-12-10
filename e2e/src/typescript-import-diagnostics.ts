import { expect } from 'playwright/test'
import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectHover, openFile, setCursor } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'typescript cross-file diagnostics from the VS Code typescript extension',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: {
      'main.ts': "import { missing } from './other.ts'\n\nexport const value = missing\n",
      'other.ts': 'export const present = 1\n',
    },
    settings: { 'editor.diagnostics': true },
  },
  async run({ page }) {
    await openFile(page, 'main.ts')
    await expect(page.locator('.Diagnostic.DiagnosticError')).toHaveCount(1, { timeout: 60_000 })
    await setCursor(page, 0, 10)
    await expectHover(page, 'has no exported member')
  },
}
