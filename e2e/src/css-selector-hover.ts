import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectHover, openFile, setCursor } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'css selector hover from the VS Code css extension',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'style.css': 'h1 {\n  color: red;\n}\n' },
  },
  async run({ page }) {
    await openFile(page, 'style.css')
    await setCursor(page, 0, 1)
    await expectHover(page, 'Selector Specificity')
  },
}
