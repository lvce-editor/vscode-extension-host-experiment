import { expect } from 'playwright/test'
import { focusEnd, getCompletionItems, openCompletions, openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'
import { createLaunchOptions, readReport } from '../VscodeHost.ts'

// What an extension is told about a file that is opened, edited, saved and closed.
export const test: E2eTest = {
  name: 'extensions see files open, change, save and close',
  launch: createLaunchOptions({ 'events.editorconfig': '\n', 'other.editorconfig': 'root = true\n' }),
  async run({ launched, page }) {
    await openFile(page, 'other.editorconfig')
    await focusEnd(page)
    // Lvce Editor sends the text to extensions with a request.
    await openCompletions(page)
    const isOpen = async (version: number): Promise<boolean> => {
      const report = await readReport(launched)
      return !!report?.documents.some(
        (document) => document.uri.endsWith('/other.editorconfig') && document.version === version,
      )
    }
    await expect.poll(() => isOpen(1), { timeout: 60_000 }).toBe(true)
    await page.keyboard.press('Escape')
    await page.keyboard.type('x')
    await openCompletions(page)
    await expect.poll(() => isOpen(2), { timeout: 30_000 }).toBe(true)
    await page.keyboard.press('Escape')
    await page.keyboard.press('Control+s')
    await expect(page.locator('.MainTabModified')).toHaveCount(0)
    await page.locator('.MainTab', { hasText: 'other.editorconfig' }).locator('.EditorTabCloseButton').click()
    await expect.poll(() => isOpen(2), { timeout: 30_000 }).toBe(false)

    await openFile(page, 'events.editorconfig')
    await focusEnd(page)
    await openCompletions(page)
    // As in VS Code, a save first fires a change event without changes: the file is no longer dirty.
    await expect(getCompletionItems(page)).toHaveText(
      ['1_open_other_v1', '2_change_other_v2_dirty', '3_clean_other_v2', '4_save_other_v2', '5_close_other_v2'],
      { timeout: 30_000 },
    )
  },
}
