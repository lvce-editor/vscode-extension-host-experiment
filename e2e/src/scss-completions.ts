import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectCompletion, focusEnd, openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'scss completions from the VS Code css extension',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'style.scss': '.card {\n  .title {\n    backgr' },
  },
  async run({ page }) {
    await openFile(page, 'style.scss')
    await focusEnd(page)
    await expectCompletion(page, 'background')
  },
}
