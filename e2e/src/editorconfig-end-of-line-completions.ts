import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectCompletion, focusEnd, openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'editorconfig end_of_line completions from EditorConfig.EditorConfig',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { '.editorconfig': 'root = true\n\n[*]\nend_of_l' },
  },
  async run({ page }) {
    await openFile(page, '.editorconfig')
    await focusEnd(page)
    await expectCompletion(page, 'end_of_line')
  },
}
