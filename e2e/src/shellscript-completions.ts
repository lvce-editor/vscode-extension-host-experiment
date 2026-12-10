import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectCompletion, focusEnd, openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'shell script completions from mads-hartmann.bash-ide-vscode',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'build.sh': '#!/bin/bash\nech' },
  },
  async run({ page }) {
    await openFile(page, 'build.sh')
    await focusEnd(page)
    await expectCompletion(page, 'echo')
  },
}
