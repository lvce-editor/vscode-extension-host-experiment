import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectHover, openFile, setCursor } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'python hover from ms-pyright.pyright',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'main.py': 'def greet(name: str) -> str:\n    return name\n' },
  },
  async run({ page }) {
    await openFile(page, 'main.py')
    await setCursor(page, 0, 5)
    await expectHover(page, 'def greet(name: str) -> str')
  },
}
