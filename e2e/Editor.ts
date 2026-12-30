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

// Moves the cursor to a zero-based row and column with the keyboard.
export const setCursor = async (page: Page, rowIndex: number, columnIndex: number): Promise<void> => {
  const rows = page.locator('.EditorRows').first()
  await rows.click()
  await page.keyboard.press('Control+Home')
  for (let i = 0; i < rowIndex; i++) {
    await page.keyboard.press('ArrowDown')
  }
  await page.keyboard.press('Home')
  for (let i = 0; i < columnIndex; i++) {
    await page.keyboard.press('ArrowRight')
  }
}

export const getHover = (page: Page) => {
  return page.locator('.EditorHover')
}

// Shows the hover at the cursor (Ctrl+H) until it contains the expected text.
// Like completions, language servers can answer before they have analyzed the
// document, so the request is repeated.
export const expectHover = async (page: Page, text: string | RegExp, timeout = 60_000): Promise<void> => {
  const hover = getHover(page)
  await expect(async () => {
    await page.keyboard.press('Escape')
    await page.keyboard.press('Control+h')
    await expect(hover).toContainText(text, { timeout: 5000 })
  }).toPass({ timeout })
}

// Lvce Editor's quick pick filters fuzzily and renders asynchronously. Waits
// until the item is listed and the list has stopped changing, then clicks it,
// so that a late update cannot move another item under the pointer.
const selectQuickPickItem = async (page: Page, label: string | RegExp): Promise<void> => {
  const items = page.locator('.QuickPickItem')
  const item = items.filter({ hasText: label })
  await expect(item).toHaveCount(1, { timeout: 30_000 })
  await expect
    .poll(
      async () => {
        const before = await items.allTextContents()
        await page.waitForTimeout(300)
        const after = await items.allTextContents()
        return JSON.stringify(before) === JSON.stringify(after) && after.some((text) => text.search(label) !== -1)
      },
      { timeout: 30_000 },
    )
    .toBe(true)
  await item.click()
}

// Runs a command from Lvce Editor's command palette. Exactly one listed item must match.
export const runCommand = async (page: Page, query: string, label: string | RegExp = query): Promise<void> => {
  const input = page.locator('#QuickPick input[name="QuickPickInput"]')
  await expect(async () => {
    await page.keyboard.press('Control+Shift+P')
    await expect(input).toBeVisible({ timeout: 5000 })
  }).toPass({ timeout: 30_000 })
  // One input event: Lvce Editor writes its state back into the input after each event,
  // so characters that are typed in quick succession can get lost.
  await input.fill(`>${query}`)
  await selectQuickPickItem(page, label)
}

export const formatDocument = (page: Page): Promise<void> => runCommand(page, 'Format Document', /^Format Document$/)

// Runs a bridge command from Lvce Editor's command palette, then selects an
// item of the quick pick that the command shows.
export const runBridgeCommand = async (
  page: Page,
  command: string,
  placeholder: string,
  query: string,
  itemLabel: string,
): Promise<void> => {
  const input = page.locator('#QuickPick input[name="QuickPickInput"]')
  await runCommand(page, command)
  await expect(input).toHaveAttribute('placeholder', placeholder, { timeout: 30_000 })
  await input.fill(query)
  await selectQuickPickItem(page, itemLabel)
}

// The html of a VS Code webview is in an inner frame of Lvce Editor's webview frame.
export const getWebview = (page: Page) => {
  return page.frameLocator('iframe').first().frameLocator('iframe.VscodeWebview')
}
