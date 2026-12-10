import { expect } from 'playwright/test'
import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectHover, openFile, setCursor } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'yaml schema diagnostics from redhat.vscode-yaml',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: {
      'config.yaml': '# yaml-language-server: $schema=./schema.json\nport: eighty\n',
      'schema.json': '{"type":"object","properties":{"port":{"type":"number"}}}',
    },
    settings: { 'editor.diagnostics': true },
  },
  async run({ page }) {
    await openFile(page, 'config.yaml')
    await expect(page.locator('.Diagnostic.DiagnosticError')).toHaveCount(1, { timeout: 60_000 })
    await setCursor(page, 1, 8)
    await expectHover(page, 'Incorrect type. Expected "number".')
  },
}
