import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectCompletion, focusEnd, openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

// The json extension does not complete file paths without a schema, so the
// file name can only come from Path Intellisense.
export const test: E2eTest = {
  name: 'json path completions from christian-kohler.path-intellisense',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'data.json': '{\n  "readme": "./', 'guide.md': '# Guide\n' },
  },
  async run({ page }) {
    await openFile(page, 'data.json')
    await focusEnd(page)
    await expectCompletion(page, 'guide.md')
  },
}
