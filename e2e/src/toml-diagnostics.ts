import { expect } from 'playwright/test'
import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'toml diagnostics from tamasfe.even-better-toml',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'Cargo.toml': '[package]\nname = "one"\nname = "two"\n' },
    settings: { 'editor.diagnostics': true },
  },
  async run({ page }) {
    await openFile(page, 'Cargo.toml')
    // An error for the duplicate key and a hint for the first one. Lvce Editor
    // renders hints like errors.
    await expect(page.locator('.Diagnostic')).toHaveCount(2, { timeout: 60_000 })
  },
}
