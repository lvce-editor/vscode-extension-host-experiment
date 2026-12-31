import { expect } from 'playwright/test'
import type { E2eTest } from '../E2eTest.ts'
import { focusEnd, openFile, runCommand } from '../Editor.ts'

// "VS Code Extension Host: Open View" lists views by name. Views with the same
// name (Claude Code and Codex each have two) are told apart by the view id in
// the description, so the item of a view can be identified.
export const test: E2eTest = {
  name: 'open view quick pick shows the view id',
  launch: {
    files: { 'README.md': '# Open view quick pick test\n' },
  },
  async run({ page }) {
    await openFile(page, 'README.md')
    await focusEnd(page)
    await runCommand(page, 'VS Code Extension Host: Open View')
    const input = page.locator('#QuickPick input[name="QuickPickInput"]')
    await expect(input).toHaveAttribute('placeholder', 'Open a view of a VS Code extension', { timeout: 30_000 })
    await input.fill('Sample Chat')
    const item = page.locator('.QuickPickItem').filter({ hasText: 'Sample Chat' })
    await expect(item).toHaveCount(1, { timeout: 30_000 })
    await expect(item).toContainText('lvce-experiment.webview-view-sample')
    await expect(item).toContainText('webviewViewSample.chat')
  },
}
