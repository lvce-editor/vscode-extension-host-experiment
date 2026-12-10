import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectCompletion, focusEnd, openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'python completions from ms-pyright.pyright',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'main.py': 'import os\nos.getcw' },
  },
  async run({ page }) {
    await openFile(page, 'main.py')
    await focusEnd(page)
    await expectCompletion(page, 'getcwd')
  },
}
