import { expect } from 'playwright/test'
import type { E2eTest } from '../E2eTest.ts'
import { expectTabIcon, expectWebviewVariable, focusEnd, getWebview, openFile, runBridgeCommand } from '../Editor.ts'

// The webview sample (test/fixtures/vscode-extensions/webview-sample) opens a
// VS Code webview panel from its command. The panel loads a script, a style
// sheet and an image through asWebviewUri and exchanges messages both ways.
export const test: E2eTest = {
  name: 'webview panel from a VS Code extension',
  launch: {
    files: { 'README.md': '# Webview test\n' },
  },
  async run({ page }) {
    await openFile(page, 'README.md')
    await focusEnd(page)
    // The bridge's command lists the commands of VS Code extensions.
    await runBridgeCommand(
      page,
      'VS Code Extension Host: Run Command',
      'Run a command of a VS Code extension',
      'Open Webview Sample',
      'Webview Sample: Open Webview Sample',
    )

    await expect(page.locator('.MainTab', { hasText: 'Webview Sample' })).toBeVisible({ timeout: 30_000 })
    // The tab label is the panel title. The generated file name (Webview Sample.vscode-webview) is not shown.
    await expect(page.locator('.MainTab .TabTitle', { hasText: /^Webview Sample$/ })).toBeVisible({ timeout: 30_000 })
    // The panel's `iconPath` for dark themes (media/tab-dark.svg). Lvce Editor's default theme is dark.
    await expectTabIcon(page, 'Webview Sample', 'fill="#ffff00"')
    // Like in VS Code, the extension's HTML is in an inner frame of the webview frame.
    const webview = getWebview(page)
    // The inner frame fills the editor (media/webviewHost.css of the outer frame).
    await expect
      .poll(
        () =>
          page
            .frameLocator('iframe')
            .first()
            .locator('iframe.VscodeWebview')
            .evaluate((frame) => frame.getBoundingClientRect().height),
        { timeout: 30_000 },
      )
      .toBeGreaterThan(300)
    const heading = webview.locator('h1.Heading')
    await expect(heading).toHaveText('Webview Sample', { timeout: 30_000 })
    // The panel's CSP has no 'unsafe-inline' for styles, so its default styles
    // come from a linked style sheet of the webview's own server.
    await expectWebviewVariable(webview.locator('body'), 'color', '--vscode-foreground')
    // main.css overrides the default button color of VS Code webviews.
    await expect(webview.locator('#increment')).toHaveCSS('color', 'rgb(0, 0, 255)')
    // main.css, loaded through asWebviewUri.
    await expect(heading).toHaveCSS('color', 'rgb(0, 128, 0)')
    await expect
      .poll(() => webview.locator('img.Icon').evaluate((image: HTMLImageElement) => image.naturalWidth), {
        timeout: 10_000,
      })
      .toBe(32)
    // main.js posts "ready", the extension answers with a greeting.
    await expect(webview.locator('#status')).toHaveText('Hello from lvce-experiment.webview-sample', {
      timeout: 30_000,
    })
    await webview.locator('#increment').click()
    await expect(webview.locator('#count')).toHaveText('Count: 1')
    await webview.locator('#increment').click()
    await expect(webview.locator('#count')).toHaveText('Count: 2')
    // The extension then sets another `iconPath` (media/tab-done.svg).
    await expectTabIcon(page, 'Webview Sample', 'fill="#00ff00"')
    // Files keep the icon of the icon theme, and the hidden webview keeps its own.
    await openFile(page, 'README.md')
    const fileIcon = page.locator('.MainTab', { hasText: 'README.md' }).locator('img.TabIcon')
    await expect(fileIcon).toHaveAttribute('src', /\/file-icons\//)
    await expectTabIcon(page, 'Webview Sample', 'fill="#00ff00"')
  },
}
