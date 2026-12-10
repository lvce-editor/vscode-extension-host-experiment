import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectHover, openFile, setCursor } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'css hover from the VS Code css extension',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'styles.css': 'h1 {\n  color: red;\n}\n' },
  },
  async run({ page }) {
    await openFile(page, 'styles.css')
    await setCursor(page, 1, 4)
    await expectHover(page, 'Sets the color of an element')
  },
}
