import { expect } from 'playwright/test'
import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { focusEnd, getCompletionItems, openCompletions, openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

// Lvce Editor's own HTML language features are disabled, so these
// completions can only come from VS Code's html-language-features extension.
export const test: E2eTest = {
  name: 'html completions from the VS Code html extension',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'index.html': '<html>\n<body>\n<di' },
  },
  async run({ page }) {
    await openFile(page, 'index.html')
    await focusEnd(page)
    await openCompletions(page)
    const items = getCompletionItems(page)
    await expect(items.filter({ hasText: /^div$/ })).toHaveCount(1, { timeout: 30_000 })
    await expect(items.filter({ hasText: /^dialog$/ })).toHaveCount(1)
  },
}
