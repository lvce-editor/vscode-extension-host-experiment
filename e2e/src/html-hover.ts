import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectHover, openFile, setCursor } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'html hover from the VS Code html extension',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'index.html': '<body>\n<div></div>\n' },
  },
  async run({ page }) {
    await openFile(page, 'index.html')
    await setCursor(page, 1, 2)
    await expectHover(page, 'The div element')
  },
}
