import { openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'
import { createLaunchOptions, expectDiagnostics } from '../VscodeHost.ts'

// Lvce Editor asks for diagnostics after an edit. Extensions publish them whenever they
// are ready, so the compat worker has to make Lvce Editor ask again.
export const test: E2eTest = {
  name: 'diagnostics that an extension publishes later appear without an edit',
  launch: createLaunchOptions({ 'late.md': '# Title\n\nSome text.\n' }),
  async run({ page }) {
    await openFile(page, 'late.md')
    await expectDiagnostics(page, 'Error', 1)
    await expectDiagnostics(page, 'Error', 2)
  },
}
