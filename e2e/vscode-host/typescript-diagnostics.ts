import { expectHover, openFile, setCursor } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'
import { createLaunchOptions, expectDiagnostics } from '../VscodeHost.ts'

export const test: E2eTest = {
  name: 'typescript diagnostics and hover from vscode.typescript-language-features',
  launch: createLaunchOptions({ 'main.ts': 'export const count: number = "one"\n' }),
  async run({ page }) {
    await openFile(page, 'main.ts')
    await expectDiagnostics(page, 'Error')
    await setCursor(page, 0, 15)
    await expectHover(page, "Type 'string' is not assignable to type 'number'")
  },
}
