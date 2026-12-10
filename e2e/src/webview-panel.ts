import { expect } from 'playwright/test'
import type { E2eTest } from '../E2eTest.ts'
import { focusEnd, openFile } from '../Editor.ts'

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
    const input = page.locator('#QuickPick input[name="QuickPickInput"]')
    await expect(async () => {
      await page.keyboard.press('Control+Shift+P')
      await expect(input).toBeVisible({ timeout: 5000 })
    }).toPass({ timeout: 30_000 })
    await input.pressSequentially('VS Code Extension Host: Run Command')
    const runCommand = page.locator('.QuickPickItem', { hasText: 'VS Code Extension Host: Run Command' })
    await expect(runCommand).toHaveCount(1, { timeout: 30_000 })
    await runCommand.click()
    await expect(input).toHaveAttribute('placeholder', 'Run a command of a VS Code extension', { timeout: 30_000 })
    await input.pressSequentially('Open Webview Sample')
    const item = page.locator('.QuickPickItem', { hasText: 'Webview Sample: Open Webview Sample' })
    await expect(item).toHaveCount(1, { timeout: 30_000 })
    await item.click()

    await expect(page.locator('.MainTab', { hasText: 'Webview Sample' })).toBeVisible({ timeout: 30_000 })
    // Like in VS Code, the extension's HTML is in an inner frame of the webview frame.
    const webview = page.frameLocator('iframe').first().frameLocator('iframe.VscodeWebview')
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
  },
}
