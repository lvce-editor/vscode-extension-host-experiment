import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectCompletion, focusEnd, openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'tsx completions from the VS Code typescript extension',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'App.tsx': 'const text = "abc"\ntext.toUpp' },
  },
  async run({ page }) {
    await openFile(page, 'App.tsx')
    await focusEnd(page)
    await expectCompletion(page, 'toUpperCase')
  },
}
