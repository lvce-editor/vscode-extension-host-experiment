import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectCompletion, focusEnd, openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'yaml schema completions from redhat.vscode-yaml',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: {
      'config.yaml': '# yaml-language-server: $schema=./schema.json\nver',
      'schema.json': '{"type":"object","properties":{"version":{"type":"string","description":"The release version"}}}',
    },
  },
  async run({ page }) {
    await openFile(page, 'config.yaml')
    await focusEnd(page)
    await expectCompletion(page, 'version')
  },
}
