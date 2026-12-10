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

// Opens completions until an item with exactly this label appears. Language
// servers can answer the first request before they have analyzed the
// document, as they do in VS Code, so the request is repeated.
export const expectCompletion = async (page: Page, label: string, timeout = 60_000): Promise<void> => {
  const item = getCompletionItems(page).filter({
    hasText: new RegExp(`^${label.replaceAll(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`),
  })
  await expect(async () => {
    await page.keyboard.press('Escape')
    await openCompletions(page)
    await expect(item).toHaveCount(1, { timeout: 5000 })
  }).toPass({ timeout })
}

export const getEditorText = (page: Page) => {
  return page.locator('.EditorRows').first()
}
