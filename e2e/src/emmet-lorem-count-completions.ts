import { expect } from 'playwright/test'
import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectCompletion, focusEnd, getEditorText, openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'html lorem abbreviation with a word count from the VS Code emmet extension',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'index.html': '<body>\nlorem3' },
  },
  async run({ page }) {
    await openFile(page, 'index.html')
    await focusEnd(page)
    await expectCompletion(page, 'lorem3')
    await page.keyboard.press('Enter')
    await expect(getEditorText(page)).toContainText('Lorem')
  },
}
