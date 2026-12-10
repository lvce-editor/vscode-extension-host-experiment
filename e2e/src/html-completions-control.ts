import { expect } from 'playwright/test'
import { bridgeExtensionId, lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { focusEnd, getCompletionItems, openCompletions, openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

// Control: with both Lvce Editor's HTML extension and the VS Code extension
// host disabled, the same scenario produces no element completions. This
// shows that the completions in html-completions come from the experiment.
export const test: E2eTest = {
  name: 'no html completions without the VS Code extension host (control)',
  launch: {
    disabledExtensions: [...lvceLanguageFeatureExtensions, bridgeExtensionId],
    files: { 'index.html': '<html>\n<body>\n<di' },
  },
  async run({ page }) {
    await openFile(page, 'index.html')
    await focusEnd(page)
    await openCompletions(page)
    // Give a (wrongly) remaining provider time to respond.
    await page.waitForTimeout(5000)
    await expect(getCompletionItems(page).filter({ hasText: /^div$/ })).toHaveCount(0)
  },
}
