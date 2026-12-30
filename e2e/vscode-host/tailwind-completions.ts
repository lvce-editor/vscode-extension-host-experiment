import { expectCompletion, focusEnd, openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'
import { createLaunchOptions } from '../VscodeHost.ts'

// The stylesheet makes this a Tailwind v4 project. The extension brings its own copy of
// Tailwind for workspaces that have not installed it.
export const test: E2eTest = {
  name: 'tailwind class completions from bradlc.vscode-tailwindcss',
  launch: createLaunchOptions({
    'app.css': '@import "tailwindcss";\n',
    'index.html': '<div class="underlin',
  }),
  async run({ page }) {
    await openFile(page, 'index.html')
    await focusEnd(page)
    await expectCompletion(page, 'underline-offset-4')
  },
}
