import { expectHover, openFile, setCursor } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'
import { createLaunchOptions, expectDiagnostics } from '../VscodeHost.ts'

// The extension uses the workspace's eslint package and configuration.
export const test: E2eTest = {
  name: 'eslint diagnostics from dbaeumer.vscode-eslint',
  launch: createLaunchOptions(
    {
      'eslint.config.js': "export default [{ rules: { 'no-debugger': 'error' } }]\n",
      'main.js': 'export const value = 1\ndebugger\n',
      'package.json': '{ "type": "module" }\n',
    },
    { packages: ['eslint'] },
  ),
  async run({ page }) {
    await openFile(page, 'main.js')
    await expectDiagnostics(page, 'Error')
    await setCursor(page, 1, 3)
    await expectHover(page, "Unexpected 'debugger' statement.")
  },
}
