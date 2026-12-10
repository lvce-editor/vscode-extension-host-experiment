import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectHover, openFile, setCursor } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

// Bash IDE shows the output of `help echo` from the installed bash.
export const test: E2eTest = {
  name: 'shell script builtin hover from mads-hartmann.bash-ide-vscode',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: { 'build.sh': '#!/bin/bash\necho hi\n' },
  },
  async run({ page }) {
    await openFile(page, 'build.sh')
    await setCursor(page, 1, 2)
    await expectHover(page, 'Write arguments to the standard output.')
  },
}
