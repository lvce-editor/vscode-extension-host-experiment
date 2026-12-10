import { expect } from 'playwright/test'
import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { focusEnd, getCompletionItems, openCompletions, openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'typescript completions from the VS Code typescript extension',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'main.ts': 'const message = "hello"\nmessage.toUpp' },
  },
  async run({ page }) {
    await openFile(page, 'main.ts')
    await focusEnd(page)
    await openCompletions(page)
    const items = getCompletionItems(page)
    // tsserver needs a moment to start the first time.
    await expect(items.filter({ hasText: /^toUpperCase$/ })).toHaveCount(1, { timeout: 60_000 })
  },
}
