import { join } from 'node:path'
import { expect } from 'playwright/test'
import type { E2eTest } from '../E2eTest.ts'
import { paths } from '../../scripts/Config.ts'
import {
  expectContainerIcon,
  expectLvceTheme,
  expectPageBackground,
  focusEnd,
  getWebview,
  openFile,
  runBridgeCommand,
} from '../Editor.ts'

// Anthropic's Claude Code extension (Anthropic.claude-code from Open VSX),
// unmodified. "Open in Side Bar" focuses its webview view, which is shown as a
// tab. The test profile has its own CLAUDE_CONFIG_DIR, so Claude Code starts
// signed out.
export const test: E2eTest = {
  name: 'claude code: the chat view renders its sign-in UI',
  launch: {
    files: { 'README.md': '# Claude Code test\n' },
  },
  async run({ launched, page }) {
    await openFile(page, 'README.md')
    await focusEnd(page)
    await runBridgeCommand(
      page,
      'VS Code Extension Host: Run Command',
      'Run a command of a VS Code extension',
      'Claude Code: Open in Side Bar',
      'Claude Code: Open in Side Bar',
    )
    await expect(page.locator('.MainTab', { hasText: 'Claude Code' })).toBeVisible({ timeout: 30_000 })
    // The icon of the view container.
    await expectContainerIcon(
      page,
      'Claude Code',
      join(paths.vscodeExtensions, 'Anthropic.claude-code/resources/claude-logo.svg'),
    )
    const webview = getWebview(page)
    // The webview sends an "init" request; the extension answers with the
    // authentication state, and the webview shows the sign-in options.
    await expect(webview.getByText('How do you want to sign in?')).toBeVisible({ timeout: 90_000 })
    await expect(webview.getByRole('button', { name: 'Claude.ai Subscription' })).toBeVisible()
    await expect
      .poll(() => launched.logs.join('\n'), { timeout: 30_000 })
      .toMatch(/Received message from webview: \{"type":"request".*"type":"init"/)
    // Lvce Editor's default theme is dark. The page behind the chat has its side bar color.
    await expect(webview.locator('body')).toHaveClass(/vscode-dark/)
    await expectLvceTheme(page)
    await expectPageBackground(page, '--SideBarBackground')
  },
}
