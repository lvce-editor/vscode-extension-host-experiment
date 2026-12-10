import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectHover, openFile, setCursor } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'tsx hover from the VS Code typescript extension',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'App.tsx': "export const title = 'Lvce'\n" },
  },
  async run({ page }) {
    await openFile(page, 'App.tsx')
    await setCursor(page, 0, 15)
    await expectHover(page, 'const title: "Lvce"')
  },
}
