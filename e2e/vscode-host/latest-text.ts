import { expect } from 'playwright/test'
import { focusEnd, getCompletionItems, openCompletions, openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'
import { createLaunchOptions } from '../VscodeHost.ts'

const rounds = 25

// Types and asks for completions right away, again and again. The test extension
// (test/fixtures/vscode-host-extensions/text-probe) answers with the line that it sees
// and compares its change events with the document. Nothing is requested twice: one
// late change, and the expected item never appears.
export const test: E2eTest = {
  name: `the extension sees the latest text in ${rounds} rounds of typing and completing`,
  launch: createLaunchOptions({ 'probe.editorconfig': '# first line\n' }),
  async run({ page }) {
    await openFile(page, 'probe.editorconfig')
    await focusEnd(page)
    let line = ''
    for (let round = 0; round < rounds; round++) {
      if (round % 5 === 4) {
        await page.keyboard.press('Backspace')
        line = line.slice(0, -1)
      }
      const typed = String.fromCharCode(97 + (round % 26)).repeat(1 + (round % 3))
      await page.keyboard.type(typed)
      line += typed
      await openCompletions(page)
      await expect(getCompletionItems(page)).toHaveText([`${line}_seen_consistent`], { timeout: 30_000 })
      await page.keyboard.press('Escape')
      await expect(getCompletionItems(page)).toHaveCount(0)
    }
  },
}
