import { openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'
import { createLaunchOptions, expectDiagnostics } from '../VscodeHost.ts'

export const test: E2eTest = {
  name: 'toml diagnostics from tamasfe.even-better-toml',
  launch: createLaunchOptions({ 'config.toml': '[server]\nport = \n' }),
  async run({ page }) {
    await openFile(page, 'config.toml')
    await expectDiagnostics(page, 'Error')
  },
}
