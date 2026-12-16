import { expect } from 'playwright/test'
import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectHover, openFile, setCursor } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'json schema diagnostics from the VS Code json extension',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: {
      'config.json': '{\n  "$schema": "./schema.json",\n  "port": "eighty"\n}\n',
      'schema.json': '{"type":"object","properties":{"port":{"type":"number"}}}',
    },
    settings: { 'editor.diagnostics': true },
  },
  async run({ page }) {
    await openFile(page, 'config.json')
    await expect(page.locator('.Diagnostic.DiagnosticWarning')).toHaveCount(1, { timeout: 60_000 })
    await setCursor(page, 2, 12)
    await expectHover(page, 'Incorrect type. Expected "number".')
  },
}
