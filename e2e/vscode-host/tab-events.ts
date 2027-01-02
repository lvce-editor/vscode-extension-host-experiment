import { expect } from 'playwright/test'
import { focusEnd, getCompletionItems, openCompletions, openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'
import { createLaunchOptions, readReport } from '../VscodeHost.ts'

// Language clients ask for the diagnostics of a file only after its tab opened, so a missing
// event means that files that are opened later never show any.
export const test: E2eTest = {
  name: 'extensions see tabs open and close',
  launch: createLaunchOptions({
    'first.editorconfig': 'root = true\n',
    'second.editorconfig': 'root = true\n',
    'tabs.editorconfig': '\n',
  }),
  async run({ launched, page }) {
    const isOpen = async (name: string): Promise<boolean> => {
      const report = await readReport(launched)
      return !!report?.documents.some((document) => document.uri.endsWith(`/${name}`))
    }
    // The first file activates the extension, so its tab is there before.
    for (const name of ['first.editorconfig', 'second.editorconfig']) {
      await openFile(page, name)
      await focusEnd(page)
      // Lvce Editor tells extensions about a file with a request.
      await openCompletions(page)
      await expect.poll(() => isOpen(name), { timeout: 60_000 }).toBe(true)
      await page.keyboard.press('Escape')
    }
    // It was a preview tab, which the second file replaced.
    await expect.poll(() => isOpen('first.editorconfig'), { timeout: 30_000 }).toBe(false)

    await openFile(page, 'tabs.editorconfig')
    await focusEnd(page)
    await openCompletions(page)
    await expect(getCompletionItems(page)).toContainText(['closed_first', 'opened_second'], { timeout: 30_000 })
  },
}
