import { expectCompletion, focusEnd, openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'
import { createLaunchOptions } from '../VscodeHost.ts'

export const test: E2eTest = {
  name: 'css completions from vscode.css-language-features',
  launch: createLaunchOptions({ 'styles.css': 'h1 {\n  backgr' }),
  async run({ page }) {
    await openFile(page, 'styles.css')
    await focusEnd(page)
    await expectCompletion(page, 'background-color')
  },
}
