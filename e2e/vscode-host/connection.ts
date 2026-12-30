import { expect } from 'playwright/test'
import { expectCompletion, focusEnd, openFile } from '../Editor.ts'
import type { E2eTest } from '../E2eTest.ts'
import { createLaunchOptions, readReport } from '../VscodeHost.ts'

// The architecture itself: an unmodified host in a utility process, connected by a
// message port to the compat worker, which is a web worker.
export const test: E2eTest = {
  name: 'the host runs in a utility process and the compat worker in a web worker',
  launch: createLaunchOptions({ 'styles.css': 'h1 {\n  colo' }),
  async run({ launched, page }) {
    await openFile(page, 'styles.css')
    await focusEnd(page)
    await expectCompletion(page, 'color')

    const processes = await launched.app.evaluate(({ app }) =>
      app.getAppMetrics().map(({ name, pid, type }) => ({ name, pid, type })),
    )
    const host = processes.find(({ name }) => name?.includes('VS Code Extension Host'))
    expect(host?.type).toBe('Utility')
    // The launcher's first message, with the process that then loads the host.
    expect(launched.logs.join('\n')).toContain(`[vscode-ext-host] pid=${host?.pid} type=utility`)
    expect(page.workers().filter((worker) => worker.url().endsWith('/dist/compatWorkerMain.js'))).toHaveLength(1)

    await expect
      .poll(async () => (await readReport(launched))?.activated ?? [], { timeout: 10_000 })
      .toContain('vscode.css-language-features')
    const report = (await readReport(launched))!
    expect(report.worker).toBe('DedicatedWorkerGlobalScope')
    expect(report.calls.implemented['MainThreadLanguageFeatures.$registerCompletionsProvider']).toBeGreaterThan(0)
    expect(report.errors).toEqual([])
  },
}
