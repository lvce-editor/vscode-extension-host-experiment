import { expectCompletion, focusEnd, openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'
import { createLaunchOptions, expectDiagnostics } from '../VscodeHost.ts'

export const test: E2eTest = {
  name: 'python diagnostics and completions from ms-pyright.pyright',
  launch: createLaunchOptions({ 'main.py': 'count: int = "one"\nname = "demo"\nname.capit' }),
  async run({ page }) {
    await openFile(page, 'main.py')
    // The wrong type and the unknown attribute "capit".
    await expectDiagnostics(page, 'Error', 2)
    await focusEnd(page)
    await expectCompletion(page, 'capitalize')
  },
}
