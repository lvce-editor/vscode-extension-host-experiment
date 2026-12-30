import { readFile } from 'node:fs/promises'
import { expect, type FrameLocator, type Locator, type Page } from 'playwright/test'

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
  // so characters that are typed in quick succession can get lost. The whole text gets lost
  // if the palette was still opening, and is then entered again.
  await expect(async () => {
    await input.fill(`>${query}`, { timeout: 2000 })
    await expect(page.locator('.QuickPickItem', { hasText: label })).toHaveCount(1, { timeout: 5000 })
  }).toPass({ timeout: 30_000 })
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

// The tab shows an image that has loaded and whose svg source contains the text.
export const expectTabIcon = async (page: Page, title: string, svgText: string): Promise<void> => {
  const icon = page.locator('.MainTab', { hasText: title }).locator('img.TabIcon')
  await expect
    .poll(
      async () => {
        const src = (await icon.getAttribute('src', { timeout: 5000 })) || ''
        const prefix = 'data:image/svg+xml;base64,'
        return src.startsWith(prefix) ? Buffer.from(src.slice(prefix.length), 'base64').toString() : src
      },
      { message: `icon of the tab ${title}`, timeout: 30_000 },
    )
    .toContain(svgText)
  await expect.poll(() => icon.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)
}

// The tab shows the icon file of a VS Code view container in the icon color of the theme.
export const expectContainerIcon = async (page: Page, title: string, iconPath: string): Promise<void> => {
  await expectTabIcon(page, title, (await readFile(iconPath)).toString('base64'))
  await expectTabIcon(page, title, '<feFlood flood-color="')
}

// The html of a VS Code webview is in an inner frame of Lvce Editor's webview frame.
export const getWebview = (page: Page) => {
  return page.frameLocator('iframe').first().frameLocator('iframe.VscodeWebview')
}

// The value of a CSS variable on the html element of Lvce Editor or of a webview.
export const getCssVariable = (root: Page | FrameLocator, name: string): Promise<string> => {
  return root
    .locator('html')
    .first()
    .evaluate((html, property) => getComputedStyle(html).getPropertyValue(property).trim(), name)
}

// A computed style of an element in a webview equals a `--vscode-*` variable of
// the webview, for example the default text color of VS Code webviews.
export const expectWebviewVariable = async (element: Locator, property: string, variable: string): Promise<void> => {
  const expected = await element.evaluate(
    (node, [cssProperty, cssVariable]) => {
      const probe = node.ownerDocument.createElement('div')
      probe.style.setProperty(cssProperty, `var(${cssVariable})`)
      node.ownerDocument.documentElement.append(probe)
      const value = getComputedStyle(probe).getPropertyValue(cssProperty)
      probe.remove()
      return value
    },
    [property, variable] as const,
  )
  expect(expected, `${variable} is set`).not.toBe('')
  await expect(element).toHaveCSS(property, expected)
}

// The webview has the colors of Lvce Editor's active color theme: `--vscode-*`
// variable -> variable of the Lvce theme.
export const expectLvceTheme = async (page: Page): Promise<void> => {
  const names = {
    '--vscode-editor-background': '--MainBackground',
    '--vscode-list-activeSelectionBackground': '--ListActiveSelectionBackground',
    '--vscode-sideBar-background': '--SideBarBackground',
  }
  for (const [vscodeName, lvceName] of Object.entries(names)) {
    const expected = await getCssVariable(page, lvceName)
    expect(expected, `${lvceName} of the Lvce theme`).not.toBe('')
    await expect.poll(() => getCssVariable(getWebview(page), vscodeName), { message: vscodeName }).toBe(expected)
  }
}

// The visible background at the left edge of the webview has the color of the Lvce theme's variable.
export const expectPageBackground = async (page: Page, lvceName: string): Promise<void> => {
  const expected = await page.evaluate((name) => {
    const element = document.createElement('div')
    element.style.backgroundColor = `var(${name})`
    document.body.append(element)
    const color = getComputedStyle(element).backgroundColor
    element.remove()
    return color
  }, lvceName)
  await expect
    .poll(() =>
      getWebview(page)
        .locator('body')
        .evaluate((body) => {
          const colors = body.ownerDocument
            .elementsFromPoint(5, body.ownerDocument.documentElement.clientHeight / 2)
            .map((element) => getComputedStyle(element).backgroundColor)
          return colors.find((color) => color !== 'rgba(0, 0, 0, 0)')
        }),
    )
    .toBe(expected)
}
