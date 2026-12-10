import { expect, type Page } from 'playwright/test'

export const openFile = async (page: Page, fileName: string): Promise<void> => {
  const item = page.locator('.Explorer .TreeItem', { hasText: fileName }).first()
  await expect(item).toBeVisible({ timeout: 30_000 })
  await item.click()
  const tab = page.locator('.MainTab', { hasText: fileName }).first()
  await expect(tab).toBeVisible({ timeout: 30_000 })
  const editor = page.locator('.Editor').first()
  await expect(editor).toBeVisible()
}

// Focuses the editor text and moves the cursor to the end of the document.
export const focusEnd = async (page: Page): Promise<void> => {
  const rows = page.locator('.EditorRows').first()
  await rows.click()
  await page.keyboard.press('Control+End')
}

export const openCompletions = async (page: Page): Promise<void> => {
  await page.keyboard.press('Control+Space')
}

export const getCompletionItems = (page: Page) => {
  return page.locator('#Completions .EditorCompletionItem')
}
