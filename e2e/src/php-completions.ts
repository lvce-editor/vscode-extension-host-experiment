import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectCompletion, focusEnd, openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

// Lvce Editor has no PHP support, the bridge contributes the language.
export const test: E2eTest = {
  name: 'php completions from the VS Code php extension',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'index.php': '<?php\narray_ma' },
  },
  async run({ page }) {
    await openFile(page, 'index.php')
    await focusEnd(page)
    await expectCompletion(page, 'array_map')
  },
}
