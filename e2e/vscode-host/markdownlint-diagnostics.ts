import { expectHover, openFile, setCursor } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'
import { createLaunchOptions, expectDiagnostics } from '../VscodeHost.ts'

export const test: E2eTest = {
  name: 'markdown warnings from DavidAnson.vscode-markdownlint',
  launch: createLaunchOptions({ 'README.md': '# Title\n\nSee https://example.com for details.\n' }),
  async run({ page }) {
    await openFile(page, 'README.md')
    await expectDiagnostics(page, 'Warning')
    await setCursor(page, 2, 8)
    await expectHover(page, 'MD034')
  },
}
