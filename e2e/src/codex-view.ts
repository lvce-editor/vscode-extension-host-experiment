import { expect } from 'playwright/test'
import type { E2eTest } from '../E2eTest.ts'
import { focusEnd, getWebview, openFile, runBridgeCommand } from '../Editor.ts'

// OpenAI's Codex extension (openai.chatgpt from Open VSX), unmodified. Its
// command opens the Codex chat, a webview view in a view container, which is
// shown as a tab. The test profile has its own CODEX_HOME, so Codex starts
// signed out.
export const test: E2eTest = {
  name: 'codex: the chat view renders its sign-in UI',
  launch: {
    files: { 'README.md': '# Codex test\n' },
  },
  async run({ launched, page }) {
    await openFile(page, 'README.md')
    await focusEnd(page)
    await runBridgeCommand(
      page,
      'VS Code Extension Host: Run Command',
      'Run a command of a VS Code extension',
      'Open Codex Sidebar',
      'Open Codex Sidebar',
    )
    await expect(page.locator('.MainTab', { hasText: 'Codex' })).toBeVisible({ timeout: 30_000 })
    const webview = getWebview(page)
    // The webview asks the extension for the account over Codex's RPC protocol
    // (webview -> extension -> codex app-server) and shows the answer: signed out.
    await expect(webview.getByText('Sign in with ChatGPT')).toBeVisible({ timeout: 90_000 })
    await expect(webview.getByText('Use API Key')).toBeVisible()
    // The webview's log messages arrive in the extension, which writes them to its log.
    await expect.poll(() => launched.logs.join('\n'), { timeout: 30_000 }).toContain('React root render requested')
    // The default dark theme's variables are applied.
    await expect(webview.locator('body')).toHaveClass(/vscode-dark/)
    await expect
      .poll(() =>
        webview
          .locator('html')
          .evaluate((html) => getComputedStyle(html).getPropertyValue('--vscode-button-background')),
      )
      .toBe('#0078d4')
  },
}
