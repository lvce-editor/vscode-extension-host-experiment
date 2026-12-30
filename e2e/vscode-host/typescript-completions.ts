import { expectCompletion, focusEnd, openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'
import { createLaunchOptions } from '../VscodeHost.ts'

export const test: E2eTest = {
  name: 'typescript completions from vscode.typescript-language-features',
  launch: createLaunchOptions({ 'main.ts': 'const message = "hello"\nmessage.toUpp' }),
  async run({ page }) {
    await openFile(page, 'main.ts')
    await focusEnd(page)
    await expectCompletion(page, 'toUpperCase')
  },
}
