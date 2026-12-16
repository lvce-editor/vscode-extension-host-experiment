import { lvceLanguageFeatureExtensions } from '../../scripts/Config.ts'
import { expectHover, openFile, setCursor } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'

export const test: E2eTest = {
  name: 'yaml schema hover from redhat.vscode-yaml',
  launch: {
    disabledExtensions: lvceLanguageFeatureExtensions,
    files: {
      'config.yaml': '# yaml-language-server: $schema=./schema.json\nversion: 1.0.0\n',
      'schema.json': '{"type":"object","properties":{"version":{"type":"string","description":"The release version"}}}',
    },
  },
  async run({ page }) {
    await openFile(page, 'config.yaml')
    await setCursor(page, 1, 2)
    await expectHover(page, 'The release version')
  },
}
