import { expect } from 'playwright/test'
import type { E2eTest } from '../E2eTest.ts'
import { focusEnd, getWebview, openFile, runBridgeCommand } from '../Editor.ts'

// Codex sets `color-scheme: dark` while it loads. Chromium then painted an almost
// black canvas instead of the editor's background behind the page.
export const test: E2eTest = {
  name: 'webviews keep the background when the page changes its color scheme',
  launch: {
    files: { 'README.md': '# Color scheme test\n' },
  },
  async run({ launched, page }) {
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
    await expect(webview.locator('h1.Heading')).toHaveText('Sample Chat', { timeout: 30_000 })
    const frame = page.frameLocator('iframe').first().locator('iframe.VscodeWebview')
    const box = await frame.boundingBox()
    if (!box) {
      throw new Error('The webview frame is not visible')
    }
    // The painted color near the bottom of the webview, below its content.
    const getPixel = async (): Promise<string> => {
      const rectangle = { height: 1, width: 1, x: Math.round(box.x + 20), y: Math.round(box.y + box.height - 20) }
      return launched.app.evaluate(async ({ BrowserWindow }, area) => {
        const image = await BrowserWindow.getAllWindows()[0].webContents.capturePage(area)
        const [blue, green, red] = image.toBitmap()
        return `rgb(${red}, ${green}, ${blue})`
      }, rectangle)
    }
    const setColorScheme = async (colorScheme: string): Promise<void> => {
      await webview.locator('html').evaluate(async (html, value) => {
        html.style.colorScheme = value
        // Until the page with the new color scheme has been painted.
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      }, colorScheme)
    }
    const background = await getPixel()
    for (const colorScheme of ['dark', 'normal']) {
      await setColorScheme(colorScheme)
      // The background must not change for a moment either.
      for (let i = 0; i < 10; i++) {
        expect(await getPixel(), `background with color-scheme: ${colorScheme}`).toBe(background)
      }
    }
  },
}
