import { expect } from 'playwright/test'
import { compatExtensionId, lvceCompetingExtensions } from '../../scripts/Config.ts'
import { formatDocument, getEditorText, openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'
import { createLaunchOptions, readReport } from '../VscodeHost.ts'

const files = {
  'README.md': '# Title\n\nSee https://example.com for details.\n',
  'config.toml': '[server]\nport = \n',
  'config.yaml': 'name: one\nname: two\n',
  'debug.js': 'export const value = 1\ndebugger\n',
  'main.py': 'count: int = "one"\n',
}

// Control, see control-completions.ts.
export const test: E2eTest = {
  name: 'no diagnostics or formatting without the VS Code extension host (control)',
  launch: createLaunchOptions(
    {
      ...files,
      'eslint.config.js': "export default [{ rules: { 'no-debugger': 'error' } }]\n",
      'main.ts': 'const   message="hello";\n',
      'package.json': '{ "type": "module" }\n',
    },
    { disabledExtensions: [...lvceCompetingExtensions, compatExtensionId], packages: ['eslint'] },
  ),
  async run({ launched, page }) {
    for (const fileName of Object.keys(files)) {
      await openFile(page, fileName)
      // Time for a provider that should not be there to respond.
      await page.waitForTimeout(3000)
      await expect(page.locator('.Diagnostic')).toHaveCount(0)
    }
    await openFile(page, 'main.ts')
    await formatDocument(page)
    await page.waitForTimeout(3000)
    await expect(getEditorText(page)).toContainText('const   message="hello";')
    expect(await readReport(launched)).toBeUndefined()
  },
}
