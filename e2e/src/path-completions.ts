import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectCompletion, focusEnd, openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

// The yaml extension does not complete paths, so the file name can only come
// from Path Intellisense.
export const test: E2eTest = {
  name: 'path completions from christian-kohler.path-intellisense',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'config.yaml': 'readme: "./', 'guide.md': '# Guide\n' },
  },
  async run({ page }) {
    await openFile(page, 'config.yaml')
    await focusEnd(page)
    await expectCompletion(page, 'guide.md')
  },
}
