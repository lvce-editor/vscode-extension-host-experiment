import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectCompletion, focusEnd, openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'shell script function completions from mads-hartmann.bash-ide-vscode',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'build.sh': '#!/bin/bash\ngreet_user() {\n  echo hi\n}\ngreet_u' },
  },
  async run({ page }) {
    await openFile(page, 'build.sh')
    await focusEnd(page)
    await expectCompletion(page, 'greet_user')
  },
}
