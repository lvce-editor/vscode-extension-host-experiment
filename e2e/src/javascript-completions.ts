import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectCompletion, focusEnd, openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'javascript completions from the VS Code typescript extension',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'main.js': "const text = 'abc'\ntext.toUpp" },
  },
  async run({ page }) {
    await openFile(page, 'main.js')
    await focusEnd(page)
    await expectCompletion(page, 'toUpperCase')
  },
}
