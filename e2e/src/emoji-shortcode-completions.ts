import { expect } from 'playwright/test'
import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectCompletion, focusEnd, getCompletionItems, getEditorText, openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

// Emojisense also offers the markdown shortcode of each emoji. Its label
// starts with `::` and it inserts `:+1:`. Enter would accept the first item, so it is clicked.
export const test: E2eTest = {
  name: 'emoji shortcode completions from bierner.emojisense',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'notes.md': 'Approved :' },
  },
  async run({ page }) {
    await openFile(page, 'notes.md')
    await focusEnd(page)
    await expectCompletion(page, '::+1 👍')
    await getCompletionItems(page).filter({ hasText: '::+1 👍' }).click()
    await expect(getEditorText(page)).toContainText('Approved :+1:')
  },
}
