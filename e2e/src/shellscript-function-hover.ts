import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectHover, openFile, setCursor } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'shell script function hover from mads-hartmann.bash-ide-vscode',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'build.sh': '#!/bin/bash\ngreet_user() {\n  echo hi\n}\ngreet_user\n' },
  },
  async run({ page }) {
    await openFile(page, 'build.sh')
    await setCursor(page, 4, 3)
    await expectHover(page, 'Function: greet_user - defined on line 2')
  },
}
