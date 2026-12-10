import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectHover, openFile, setCursor } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'less hover from the VS Code css extension',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'style.less': '.card {\n  display: block;\n}\n' },
  },
  async run({ page }) {
    await openFile(page, 'style.less')
    await setCursor(page, 1, 4)
    await expectHover(page, 'determines the type of box')
  },
}
