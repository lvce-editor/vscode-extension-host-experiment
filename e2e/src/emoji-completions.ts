import { expect } from 'playwright/test'
import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectCompletion, focusEnd, getEditorText, openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

// Emoji labels start with `:`. Lvce Editor filters completions by the word
// before the cursor and only matches it at word boundaries of a label, so a
// typed `:rock` hides `::rocket`. After a bare `:` nothing is filtered.
export const test: E2eTest = {
  name: 'emoji completions from bierner.emojisense',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'notes.md': 'Thumbs :' },
  },
  async run({ page }) {
    await openFile(page, 'notes.md')
    await focusEnd(page)
    await expectCompletion(page, ':-1: 👎')
    await page.keyboard.press('Enter')
    await expect(getEditorText(page)).toContainText('Thumbs 👎')
  },
}
