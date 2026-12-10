import { expect } from 'playwright/test'
import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { focusEnd, getCompletionItems, openCompletions, openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'css completions from the VS Code css extension',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'style.css': 'body {\n  backgr' },
  },
  async run({ page }) {
    await openFile(page, 'style.css')
    await focusEnd(page)
    await openCompletions(page)
    const items = getCompletionItems(page)
    await expect(items.filter({ hasText: /^background-color$/ })).toHaveCount(1, { timeout: 30_000 })
  },
}
