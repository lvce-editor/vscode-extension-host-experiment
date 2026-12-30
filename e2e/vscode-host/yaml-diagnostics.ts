import { expectHover, openFile, setCursor } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'
import { createLaunchOptions, expectDiagnostics } from '../VscodeHost.ts'

export const test: E2eTest = {
  name: 'yaml schema diagnostics from redhat.vscode-yaml',
  launch: createLaunchOptions({
    'config.yaml': '# yaml-language-server: $schema=./schema.json\nport: eighty\n',
    'schema.json': '{"type":"object","properties":{"port":{"type":"number"}}}',
  }),
  async run({ page }) {
    await openFile(page, 'config.yaml')
    await expectDiagnostics(page, 'Error')
    await setCursor(page, 1, 8)
    await expectHover(page, 'Incorrect type. Expected "number".')
  },
}
