import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectCompletion, focusEnd, openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'typescript array completions from the VS Code typescript extension',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'main.ts': 'const numbers = [1, 2, 3]\nnumbers.fil' },
  },
  async run({ page }) {
    await openFile(page, 'main.ts')
    await focusEnd(page)
    await expectCompletion(page, 'filter')
  },
}
