import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectHover, openFile, setCursor } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'json schema hover from the VS Code json extension',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: {
      'config.json': '{\n  "$schema": "./schema.json",\n  "name": "demo"\n}\n',
      'schema.json':
        '{"type":"object","properties":{"name":{"type":"string","description":"The name of the project"}}}',
    },
  },
  async run({ page }) {
    await openFile(page, 'config.json')
    await setCursor(page, 2, 4)
    await expectHover(page, 'The name of the project')
  },
}
