import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectCompletion, focusEnd, openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'json schema completions from the VS Code json extension',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: {
      'config.json': '{\n  "$schema": "./schema.json",\n  "',
      'schema.json':
        '{"type":"object","properties":{"name":{"type":"string","description":"The name of the project"},"version":{"type":"string"}}}',
    },
  },
  async run({ page }) {
    await openFile(page, 'config.json')
    await focusEnd(page)
    await expectCompletion(page, 'name')
  },
}
