import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectHover, openFile, setCursor } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'php hover from the VS Code php extension',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'index.php': '<?php\nstrlen("abc");\n' },
  },
  async run({ page }) {
    await openFile(page, 'index.php')
    await setCursor(page, 1, 2)
    await expectHover(page, 'Get string length')
  },
}
