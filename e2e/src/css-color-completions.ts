import { expect } from 'playwright/test'
import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectCompletion, focusEnd, getCompletionItems, openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'css color completions from the VS Code css extension',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'style.css': 'h1 {\n  color: rebecca' },
  },
  async run({ page }) {
    await openFile(page, 'style.css')
    await focusEnd(page)
    await expectCompletion(page, 'rebeccapurple')
    // rebeccapurple is #663399, shown as a swatch instead of the value icon.
    const swatch = getCompletionItems(page)
      .filter({ hasText: /^rebeccapurple$/ })
      .locator('.ColorSwatch')
    await expect(swatch).toHaveCount(1)
    await expect
      .poll(() => swatch.evaluate((element) => getComputedStyle(element).backgroundColor))
      .toBe('rgb(102, 51, 153)')
  },
}
