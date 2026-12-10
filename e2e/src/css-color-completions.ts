import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectCompletion, focusEnd, openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'css color completions from the VS Code css extension',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'style.css': 'h1 {\n  color: rebecca' },
  },
  async run({ page }) {
    await openFile(page, 'style.css')
    await focusEnd(page)
    await expectCompletion(page, 'rebeccapurple')
  },
}
