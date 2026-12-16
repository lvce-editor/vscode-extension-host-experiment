import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectHover, openFile, setCursor } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'typescript hover from the VS Code typescript extension',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'main.ts': "export const message = 'hello'\n" },
  },
  async run({ page }) {
    await openFile(page, 'main.ts')
    await setCursor(page, 0, 15)
    await expectHover(page, 'const message: "hello"')
  },
}
