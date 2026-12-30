// Runs the declarative cases of e2e/extensions in Lvce Editor, the way a user would:
// with the keyboard, the command palette and the visible result.
import { basename } from 'node:path'
import { expect, type Locator, type Page } from 'playwright/test'
import type { E2eTest } from './E2eTest.ts'
import { expectHover, getCompletionItems, openCompletions, runCommand } from './Editor.ts'
import {
  type ColorThemeCase,
  type ExtensionCase,
  type ExtensionSuite,
  type IconThemeCase,
  parseMarkedText,
  type TextCase,
} from './ExtensionSuite.ts'
import type { LaunchedApp } from './Launch.ts'
import { createLaunchOptions, readReport } from './VscodeHost.ts'

// Language servers can answer before they have analyzed the file, so requests are repeated.
const timeout = Number(process.env.E2E_TIMEOUT) || 60_000

const escape = (text: string): string => text.replaceAll(/[.*+?^${}()|[\]\\]/g, '\\$&')

const exactly = (text: string): RegExp => new RegExp(`^\\s*${escape(text)}\\s*$`)

// Lvce Editor draws a tab as spaces.
const toVisibleText = (text: string): string => text.replaceAll('\t', '  ')

const getTreeItem = (page: Page, name: string): Locator => {
  return page.locator('.Explorer .TreeItem', { hasText: exactly(name) }).first()
}

const openPath = async (page: Page, path: string): Promise<void> => {
  const names = path.split('/')
  for (const name of names) {
    const item = getTreeItem(page, name)
    await expect(item).toBeVisible({ timeout: 30_000 })
    if (name === names.at(-1) || (await item.getAttribute('aria-expanded')) !== 'true') {
      await item.click()
    }
  }
  await expect(page.locator('.MainTab', { hasText: names.at(-1) }).first()).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('.EditorRow').first()).toBeAttached({ timeout: 30_000 })
}

// The row of the cursor in the editor. The status bar sometimes keeps the old position, for
// example if a file is opened at an empty selection.
const getCursorRow = (page: Page): Promise<number> => {
  return page.evaluate(() => {
    const cursor = document.querySelector('.EditorCursor')?.getBoundingClientRect()
    const rows = [...document.querySelectorAll('.EditorRow')].map((row) => row.getBoundingClientRect())
    return cursor ? rows.findIndex((row) => Math.abs(row.top - cursor.top) < row.height / 2) : -1
  })
}

const toPosition = (text: string, offset: number) => {
  const lines = text.slice(0, offset).split('\n')
  const line = lines.at(-1)!
  return { column: toVisibleText(line).length, row: lines.length - 1 }
}

// Where a character is on the screen.
const getPoint = (page: Page, row: number, column: number): Promise<{ readonly x: number; readonly y: number }> => {
  return page
    .locator('.EditorRow')
    .nth(row)
    .evaluate((node, index) => {
      const { height, left, top } = node.getBoundingClientRect()
      const y = top + height / 2
      const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT)
      let rest = index
      for (let text = walker.nextNode(); text; text = walker.nextNode()) {
        const { length } = text.textContent ?? ''
        if (rest <= length) {
          const range = document.createRange()
          range.setStart(text, rest)
          range.setEnd(text, rest)
          return { x: range.getBoundingClientRect().left, y }
        }
        rest -= length
      }
      return { x: left, y }
    }, column)
}

const expectCursor = async (page: Page, row: number, column: number): Promise<void> => {
  await expect(async () => {
    const { x } = await getPoint(page, row, column)
    const left = await page.evaluate(() => document.querySelector('.EditorCursor')?.getBoundingClientRect().left)
    expect(await getCursorRow(page)).toBe(row)
    expect(Math.abs((left ?? Infinity) - x)).toBeLessThan(3)
  }).toPass({ timeout: 3000 })
}

// With the mouse: keys that are pressed in quick succession can overtake each other.
const select = async (page: Page, { endOffset, startOffset, text }: ReturnType<typeof parseMarkedText>) => {
  const start = toPosition(text, startOffset)
  const end = toPosition(text, endOffset)
  await expect(async () => {
    const from = await getPoint(page, start.row, start.column)
    const to = await getPoint(page, end.row, end.column)
    await page.mouse.click(from.x + 1, from.y)
    await expectCursor(page, start.row, start.column)
    if (endOffset > startOffset) {
      await page.mouse.down()
      await page.mouse.move(to.x + 1, to.y, { steps: 5 })
      await page.mouse.up()
      await expectCursor(page, end.row, end.column)
    }
  }).toPass({ timeout: 30_000 })
}

// The text that the editor shows. Lvce Editor draws only the visible lines, so the files are short.
const getText = (page: Page): Promise<string> => {
  return page
    .locator('.EditorRows')
    .first()
    .evaluate((rows) => [...rows.children].map((row) => row.textContent).join('\n'))
}

const expectText = async (page: Page, text: string, wait = timeout): Promise<void> => {
  await expect.poll(() => getText(page), { timeout: wait }).toBe(toVisibleText(text))
}

// Lvce Editor can lose the content of the panel when a tab is chosen while the panel opens,
// so the tab is only clicked if it is not selected already.
const openProblems = async (page: Page): Promise<void> => {
  const tab = page.locator('.PanelTab[name="Problems"]')
  if (!(await tab.isVisible())) {
    await runCommand(page, 'Layout: Toggle Panel')
    await expect(tab).toBeVisible()
  }
  if ((await tab.getAttribute('aria-selected')) !== 'true') {
    await tab.click()
  }
}

const showProblems = async (page: Page): Promise<Locator> => {
  await openProblems(page)
  return page.locator('.ProblemLabel')
}

// Adds a space at the end of the file and removes it again.
const editAndRestore = async (page: Page): Promise<void> => {
  await page.locator('.EditorRow').last().click({ timeout: 2000 })
  await page.keyboard.insertText(' ')
  await page.waitForTimeout(1000)
  await page.keyboard.press('Backspace')
}

// Some language servers, for example the one for Luau, answer before they have their settings
// and check the file again only after an edit. And Lvce Editor sometimes has the problems but
// leaves the list empty until the panel is opened again.
const expectProblem = async (page: Page, problem: Locator): Promise<void> => {
  await expect(async () => {
    await openProblems(page)
    try {
      await expect(problem).toBeVisible({ timeout: Math.min(timeout, 15_000) })
    } catch (error) {
      if ((await page.locator('.Diagnostic').count()) === 0) {
        await editAndRestore(page)
      } else {
        await page.locator('.Panel button[title="Close"]').click({ timeout: 2000 })
      }
      throw error
    }
  }).toPass({ timeout: timeout * 2 })
}

const setOnlyCursor = async (page: Page, testCase: TextCase): Promise<void> => {
  if (/[‸«]/.test(testCase.text)) {
    await select(page, parseMarkedText(testCase.text))
  }
}

const getQuickPick = (page: Page) => ({
  input: page.locator('#QuickPick input[name="QuickPickInput"], .QuickPick input').first(),
  items: page.locator('.QuickPickItem'),
})

// Chooses an item of a quick pick, or types into an input box if no item has this label.
const answer = async (page: Page, value: string): Promise<void> => {
  const { input, items } = getQuickPick(page)
  const item = items.filter({ has: page.locator('.QuickPickItemLabel', { hasText: exactly(value) }) }).first()
  await expect(async () => {
    await expect(input).toBeVisible({ timeout: 2000 })
    // The command palette closes first.
    expect(await input.inputValue()).not.toMatch(/^>/)
    if (await item.isVisible()) {
      await item.click({ timeout: 2000 })
      return
    }
    if ((await items.count()) > 0) {
      await input.fill(value, { timeout: 2000 })
      await expect(item).toBeVisible({ timeout: 2000 })
      await item.click({ timeout: 2000 })
      return
    }
    await page.waitForTimeout(500)
    expect(await items.count()).toBe(0)
    await input.fill(value)
    await input.press('Enter')
  }).toPass({ timeout: 30_000 })
}

const runTextCase = async (page: Page, testCase: TextCase, workspace: string): Promise<void> => {
  const { text } = parseMarkedText(testCase.text)
  await openPath(page, testCase.file)
  await setOnlyCursor(page, testCase)
  switch (testCase.kind) {
    case 'clean': {
      const { endOffset } = parseMarkedText(testCase.text)
      // Whole lines at once, because Lvce Editor closes brackets and quotes that are typed.
      for (const [index, line] of testCase.mistake.split('\n').entries()) {
        if (index > 0) {
          await page.keyboard.press('Enter')
        }
        if (line) {
          await page.keyboard.insertText(line)
        }
        await page.waitForTimeout(100)
      }
      await expectText(page, text.slice(0, endOffset) + testCase.mistake + text.slice(endOffset), 5000)
      const problems = await showProblems(page)
      await expectProblem(page, problems.first())
      await expect(async () => {
        await select(page, parseMarkedText(`${text.slice(0, endOffset)}«${testCase.mistake}»${text.slice(endOffset)}`))
        await page.keyboard.press('Delete')
        await expectText(page, text, 2000)
      }).toPass({ timeout: 30_000 })
      await expect(problems).toHaveCount(0, { timeout })
      return
    }
    case 'code-action': {
      const item = page.locator(`.SourceActionItem`, { hasText: exactly(testCase.action) }).first()
      await expect(async () => {
        await page.keyboard.press('Escape')
        await setOnlyCursor(page, testCase)
        await page.keyboard.press('Control+.')
        await expect(item).toBeVisible({ timeout: 5000 })
      }).toPass({ timeout })
      await item.click()
      return expectText(page, testCase.result)
    }
    case 'command': {
      await runCommand(page, testCase.command, exactly(testCase.command))
      for (const value of testCase.answers ?? []) {
        await answer(page, value)
      }
      if (testCase.notification) {
        const notification = page.locator('.Notification', { hasText: testCase.notification }).first()
        await expect(notification).toBeVisible({ timeout })
      }
      return testCase.result === undefined ? undefined : expectText(page, testCase.result)
    }
    case 'completion': {
      const item = getCompletionItems(page)
        .filter({ hasText: exactly(testCase.label) })
        .first()
      await expect(async () => {
        await page.keyboard.press('Escape')
        await openCompletions(page)
        await expect(item).toBeVisible({ timeout: 5000 })
      }).toPass({ timeout })
      if (testCase.result !== undefined) {
        await item.click()
        await expectText(page, testCase.result)
      }
      return
    }
    case 'definition': {
      const target = testCase.targetFile ?? testCase.file
      const content = testCase.targetFile === undefined ? text : (testCase.files?.[target] ?? '')
      const row = content.split('\n').indexOf(testCase.targetLine)
      const before = await getCursorRow(page)
      const source = page.locator('.MainTabSelected', { hasText: basename(testCase.file) })
      await expect(async () => {
        if ((await source.isVisible()) && (await getCursorRow(page)) === before) {
          // Lvce Editor sometimes ignores the key until the editor is clicked again.
          await setOnlyCursor(page, testCase)
          await page.keyboard.press('F12')
        }
        await expect(page.locator('.MainTabSelected', { hasText: basename(target) })).toBeVisible({ timeout: 4000 })
        await expect.poll(() => getCursorRow(page), { timeout: 4000 }).toBe(row)
      }).toPass({ timeout })
      return
    }
    case 'diagnostic': {
      const problems = await showProblems(page)
      await expectProblem(page, problems.filter({ hasText: testCase.message }).first())
      await expect(page.locator('.Diagnostic').first()).toBeAttached({ timeout })
      return
    }
    case 'format':
      await expect(async () => {
        await runCommand(page, 'Format Document', /^Format Document$/)
        await expectText(page, testCase.result, 5000)
      }).toPass({ timeout })
      return
    case 'hover':
      return expectHover(page, testCase.message, timeout)
    case 'references': {
      const message = `${testCase.count} result${testCase.count === 1 ? '' : 's'} in `
      await expect(async () => {
        await setOnlyCursor(page, testCase)
        await page.keyboard.press('Shift+F12')
        await expect(page.locator('.LocationsMessage')).toContainText(message, { timeout: 5000 })
      }).toPass({ timeout })
      return
    }
    case 'rename': {
      const input = page.locator('.RenameInputBox')
      await expect(async () => {
        if (!(await input.isVisible())) {
          await setOnlyCursor(page, testCase)
          await page.keyboard.press('F2')
        }
        await expect(input).toBeVisible({ timeout: 5000 })
        await input.fill(testCase.newName)
        await input.press('Enter')
        await expectText(page, testCase.result, 5000)
      }).toPass({ timeout })
      return
    }
    case 'status-bar':
      await expect(page.locator('.StatusBarItemsLeft .StatusBarItem', { hasText: testCase.item })).toBeVisible({
        timeout,
      })
      return
    default:
      throw new Error(`Unknown case in ${workspace}: ${JSON.stringify(testCase satisfies never)}`)
  }
}

const runColorThemeCase = async (page: Page, testCase: ColorThemeCase): Promise<void> => {
  if (testCase.file) {
    await openPath(page, testCase.file)
  }
  for (const [selector, properties] of Object.entries(testCase.colors)) {
    for (const [property, color] of Object.entries(properties)) {
      const element = page.locator(selector).first()
      await expect(element).toBeAttached({ timeout: 30_000 })
      // The browser normalizes the expected color the same way as the actual one.
      const read = () =>
        element.evaluate(
          (node, [name, value]) => {
            const probe = document.createElement('div')
            probe.style.color = value
            document.body.append(probe)
            const expected = getComputedStyle(probe).color
            probe.remove()
            return { actual: getComputedStyle(node).getPropertyValue(name), expected }
          },
          [property, color] as const,
        )
      const { expected } = await read()
      await expect
        .poll(async () => (await read()).actual, { message: `${property} of ${selector}`, timeout: 15_000 })
        .toBe(expected)
    }
  }
}

const runIconThemeCase = async (page: Page, testCase: IconThemeCase): Promise<void> => {
  if (testCase.expanded) {
    await getTreeItem(page, testCase.expanded).click()
  }
  for (const [name, icon] of Object.entries(testCase.icons)) {
    const image = getTreeItem(page, basename(name)).locator('img.FileIcon')
    await expect(image).toHaveAttribute('src', new RegExp(`${escape(icon)}$`), { timeout: 30_000 })
    // The file exists and is an image.
    await expect
      .poll(() => image.evaluate((node) => (node as HTMLImageElement).naturalWidth), { timeout: 10_000 })
      .toBeGreaterThan(0)
  }
}

const getFiles = (testCase: ExtensionCase): Readonly<Record<string, string>> => {
  switch (testCase.kind) {
    case 'color-theme':
      return testCase.file ? { [testCase.file]: testCase.text ?? '' } : { 'a.txt': '' }
    case 'icon-theme':
      return Object.fromEntries(
        Object.keys(testCase.icons).map((name) => [name.endsWith('/') ? `${name}.gitkeep` : name, '']),
      )
    default:
      return { ...testCase.files, [testCase.file]: parseMarkedText(testCase.text).text }
  }
}

const getSettings = (testCase: ExtensionCase, suite: ExtensionSuite): Record<string, unknown> => {
  switch (testCase.kind) {
    case 'color-theme':
      return { 'workbench.colorTheme': testCase.theme }
    case 'icon-theme':
      return { 'workbench.iconTheme': testCase.theme }
    default:
      return { 'vscodeCompat.settings': { ...suite.settings, ...testCase.settings } }
  }
}

const runCase = async (page: Page, testCase: ExtensionCase, launched: LaunchedApp): Promise<void> => {
  switch (testCase.kind) {
    case 'color-theme':
      return runColorThemeCase(page, testCase)
    case 'icon-theme':
      return runIconThemeCase(page, testCase)
    default: {
      await runTextCase(page, testCase, launched.workspace)
      const report = await readReport(launched)
      expect(report?.errors.filter((error) => error.includes('failed to activate')) ?? []).toEqual([])
    }
  }
}

export const createExtensionTests = (suite: ExtensionSuite): readonly E2eTest[] => {
  return suite.tests.map((testCase) => ({
    launch: createLaunchOptions(
      { ...suite.files, ...getFiles(testCase) },
      { packages: suite.packages, settings: getSettings(testCase, suite) },
    ),
    name: testCase.name,
    run: ({ launched, page }) => runCase(page, testCase, launched),
  }))
}

export const getScreenshotName = (index: number, name: string): string => {
  const slug = name
    .toLowerCase()
    .replaceAll(/[^a-z\d]+/g, '-')
    .replaceAll(/^-|-$/g, '')
  return `${String(index + 1).padStart(2, '0')}-${slug.slice(0, 60)}`
}
