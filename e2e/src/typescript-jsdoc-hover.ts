import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectHover, openFile, setCursor } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'typescript jsdoc hover from the VS Code typescript extension',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: {
      'main.ts': '/** Adds two numbers. */\nexport const add = (a: number, b: number): number => a + b\nadd(1, 2)\n',
    },
  },
  async run({ page }) {
    await openFile(page, 'main.ts')
    await setCursor(page, 2, 1)
    await expectHover(page, 'Adds two numbers.')
  },
}
