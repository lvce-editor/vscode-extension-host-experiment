import { expect } from 'playwright/test'
import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectCompletion, focusEnd, getEditorText, openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

// Lvce Editor only matches the typed word at word boundaries of a label, so
// abbreviations such as `ul>li` are filtered out. `lorem` is a plain word.
// Its text is random, only the start is fixed. Emmet also inserts commas after
// random words, including the first one ("Lorem, ipsum").
export const test: E2eTest = {
  name: 'html abbreviations from the VS Code emmet extension',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'index.html': '<body>\nlorem' },
  },
  async run({ page }) {
    await openFile(page, 'index.html')
    await focusEnd(page)
    await expectCompletion(page, 'lorem')
    await page.keyboard.press('Enter')
    await expect(getEditorText(page)).toContainText(/Lorem,? ipsum/)
  },
}
