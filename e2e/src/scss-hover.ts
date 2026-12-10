import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectHover, openFile, setCursor } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'scss hover from the VS Code css extension',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'style.scss': '.card {\n  .title {\n    color: red;\n  }\n}\n' },
  },
  async run({ page }) {
    await openFile(page, 'style.scss')
    await setCursor(page, 2, 6)
    await expectHover(page, 'Sets the color of an element')
  },
}
