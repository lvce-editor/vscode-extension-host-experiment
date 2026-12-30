import { expect } from 'playwright/test'
import { formatDocument, getEditorText, openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'
import { createLaunchOptions } from '../VscodeHost.ts'

export const test: E2eTest = {
  name: 'formatting with esbenp.prettier-vscode',
  launch: createLaunchOptions({
    '.prettierrc': '{ "semi": false, "singleQuote": true }\n',
    'main.ts': 'const   message="hello";\n',
  }),
  async run({ page }) {
    await openFile(page, 'main.ts')
    await expect(getEditorText(page)).toContainText('const   message="hello";')
    await formatDocument(page)
    // Without the semicolon and with single quotes: the workspace's configuration.
    await expect(getEditorText(page)).toHaveText("const message = 'hello'", { timeout: 60_000 })
  },
}
