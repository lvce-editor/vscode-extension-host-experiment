import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectCompletion, focusEnd, openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'less completions from the VS Code css extension',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'style.less': '@size: 2px;\n.card {\n  marg' },
  },
  async run({ page }) {
    await openFile(page, 'style.less')
    await focusEnd(page)
    await expectCompletion(page, 'margin')
  },
}
