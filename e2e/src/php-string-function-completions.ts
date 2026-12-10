import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectCompletion, focusEnd, openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'php string function completions from the VS Code php extension',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'index.php': '<?php\nstr_repl' },
  },
  async run({ page }) {
    await openFile(page, 'index.php')
    await focusEnd(page)
    await expectCompletion(page, 'str_replace')
  },
}
