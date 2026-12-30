import { expect } from 'playwright/test'
import type { E2eTest } from '../E2eTest.ts'
import {
  expectLvceTheme,
  focusEnd,
  getCssVariable,
  getWebview,
  openFile,
  runBridgeCommand,
  runCommand,
} from '../Editor.ts'

// Webviews get the colors of Lvce Editor's active color theme. Webviews that
// open after the theme changed get the new colors.
export const test: E2eTest = {
  name: 'webviews use the active Lvce Editor color theme',
  launch: {
    files: { 'README.md': '# Webview theme test\n' },
  },
  async run({ page }) {
    await openFile(page, 'README.md')
    await focusEnd(page)
    await runBridgeCommand(
      page,
      'VS Code Extension Host: Open View',
      'Open a view of a VS Code extension',
      'Sample Chat',
      'Sample Chat',
    )
    const webview = getWebview(page)
    const heading = webview.locator('h1.Heading')
    await expect(heading).toHaveText('Sample Chat', { timeout: 30_000 })
    await expect(webview.locator('body')).toHaveClass('vscode-dark')
    await expectLvceTheme(page)

    // "ayu" is a light theme.
    await openFile(page, 'README.md')
    const oldBackground = await getCssVariable(page, '--SideBarBackground')
    await runCommand(page, 'Color Theme', 'Preferences: Color Theme')
    const input = page.locator('#QuickPick input[name="QuickPickInput"]')
    await expect(page.locator('.QuickPickItem', { hasText: 'ayu' })).toBeVisible({ timeout: 30_000 })
    await input.fill('ayu')
    await expect(page.locator('.QuickPickItem')).toHaveCount(1)
    await page.locator('.QuickPickItem', { hasText: 'ayu' }).click()
    await expect.poll(() => getCssVariable(page, '--SideBarBackground')).not.toBe(oldBackground)

    await runBridgeCommand(
      page,
      'VS Code Extension Host: Run Command',
      'Run a command of a VS Code extension',
      'Open Webview Sample',
      'Webview Sample: Open Webview Sample',
    )
    await expect(heading).toHaveText('Webview Sample', { timeout: 30_000 })
    await expect(webview.locator('body')).toHaveClass('vscode-light')
    await expectLvceTheme(page)
  },
}
