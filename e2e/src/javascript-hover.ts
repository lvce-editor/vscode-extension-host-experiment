import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectHover, openFile, setCursor } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'javascript hover from the VS Code typescript extension',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'main.js': 'function add(a, b) {\n  return a + b\n}\n' },
  },
  async run({ page }) {
    await openFile(page, 'main.js')
    await setCursor(page, 0, 10)
    await expectHover(page, 'function add(a: any, b: any): any')
  },
}
