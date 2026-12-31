import { join } from 'node:path'
import { expect } from 'playwright/test'
import type { E2eTest } from '../E2eTest.ts'
import { root } from '../../scripts/Config.ts'
import {
  expectContainerIcon,
  expectWebviewVariable,
  focusEnd,
  getWebview,
  openFile,
  runBridgeCommand,
} from '../Editor.ts'

// The webview view sample (test/fixtures/vscode-extensions/webview-view-sample)
// contributes a webview view in its own view container, like the Claude Code
// and Codex chats. "VS Code Extension Host: Open View" opens it as a tab.
export const test: E2eTest = {
  name: 'webview view from a VS Code extension',
  launch: {
    files: { 'README.md': '# Webview view test\n' },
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
    await expect(page.locator('.MainTab', { hasText: 'Sample Chat' })).toBeVisible({ timeout: 30_000 })
    const iconPath = 'test/fixtures/vscode-extensions/webview-view-sample/media/icon.svg'
    await expectContainerIcon(page, 'Sample Chat', join(root, iconPath))
    const webview = getWebview(page)
    await expect(webview.locator('h1.Heading')).toHaveText('Sample Chat', { timeout: 30_000 })
    // main.js posts "ready", the provider answers.
    await expect(webview.locator('#status')).toHaveText('Signed out (lvce-experiment.webview-view-sample)', {
      timeout: 30_000,
    })
    // Without an extension style, the webview has VS Code's default styles: the
    // text color and font of the theme and the input of the dark theme.
    await expectWebviewVariable(webview.locator('body'), 'color', '--vscode-foreground')
    await expect(webview.locator('body')).toHaveCSS('font-size', '13px')
    await expectWebviewVariable(webview.locator('#input'), 'background-color', '--vscode-input-background')
    await webview.locator('#input').fill('hello')
    await webview.locator('#input').press('Enter')
    await expect(webview.locator('#replies li')).toHaveText(['Echo: hello'], { timeout: 30_000 })
  },
}
