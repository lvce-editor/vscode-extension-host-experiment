import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectCompletion, focusEnd, openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'html aria attribute completions from the VS Code html extension',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'index.html': '<body>\n<div aria-lab' },
  },
  async run({ page }) {
    await openFile(page, 'index.html')
    await focusEnd(page)
    await expectCompletion(page, 'aria-label')
  },
}
