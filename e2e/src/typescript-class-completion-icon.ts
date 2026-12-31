import { expect } from 'playwright/test'
import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectCompletion, focusEnd, getCompletionItems, openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

// VS Code reports a class declaration as CompletionItemKind.Class. The row must
// show the class symbol icon instead of the generic value icon.
export const test: E2eTest = {
  name: 'typescript class completion shows the class icon',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'main.ts': 'class Greeter {}\nGre' },
  },
  async run({ page }) {
    await openFile(page, 'main.ts')
    await focusEnd(page)
    await expectCompletion(page, 'Greeter')
    const item = getCompletionItems(page).filter({ hasText: /^Greeter$/ })
    await expect(item.locator('.SymbolClass')).toHaveCount(1)
  },
}
