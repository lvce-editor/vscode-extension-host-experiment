import { expect } from 'playwright/test'
import { compatExtensionId, lvceCompetingExtensions } from '../../scripts/Config.ts'
import { focusEnd, getCompletionItems, openCompletions, openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'
import { createLaunchOptions, readReport } from '../VscodeHost.ts'

const files = {
  'App.vue': '<template>\n  <h1>Title</h1>\n</template>\n\n<style>\nh1 {\n  backgr',
  'index.html': '<div class="underlin',
  'main.ts': 'const message = "hello"\nmessage.toUpp',
  'styles.css': 'h1 {\n  backgr',
}

// Control: the same inputs as in the other tests, without the new host. There are no
// results, so the ones in the other tests come from the VS Code extensions.
export const test: E2eTest = {
  name: 'no completions without the VS Code extension host (control)',
  launch: createLaunchOptions(
    { ...files, 'app.css': '@import "tailwindcss";\n' },
    { disabledExtensions: [...lvceCompetingExtensions, compatExtensionId] },
  ),
  async run({ launched, page }) {
    for (const fileName of Object.keys(files)) {
      await openFile(page, fileName)
      await focusEnd(page)
      await openCompletions(page)
      // Time for a provider that should not be there to respond.
      await page.waitForTimeout(3000)
      await expect(
        getCompletionItems(page).filter({ hasText: /^(underline-offset-4|toUpperCase|background-color)$/ }),
      ).toHaveCount(0)
      await page.keyboard.press('Escape')
    }
    expect(await readReport(launched)).toBeUndefined()
  },
}
