import { expectCompletion, focusEnd, openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'
import { createLaunchOptions } from '../VscodeHost.ts'

export const test: E2eTest = {
  name: 'vue style completions from Vue.volar',
  launch: createLaunchOptions({
    'App.vue': '<template>\n  <h1>Title</h1>\n</template>\n\n<style>\nh1 {\n  backgr',
  }),
  async run({ page }) {
    await openFile(page, 'App.vue')
    await focusEnd(page)
    await expectCompletion(page, 'background-color')
  },
}
