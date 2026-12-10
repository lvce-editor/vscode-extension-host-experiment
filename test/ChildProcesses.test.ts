import assert from 'node:assert/strict'
import childProcess from 'node:child_process'
import { once } from 'node:events'
import { test } from 'node:test'
import { ExtensionHost, installVscodeModule } from '../src/host/ExtensionHost.ts'

test('dispose ends processes that extensions started and prevents restarts', async () => {
  const host = new ExtensionHost({ extensionsPath: '/nonexistent' })
  installVscodeModule(host)
  const child = childProcess.spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'])
  assert.ok(host.childProcesses.has(child))
  const exited = once(child, 'exit')
  await host.dispose()
  const [code, signal] = await exited
  assert.equal(code, null)
  assert.equal(signal, 'SIGTERM')
  assert.equal(host.childProcesses.size, 0)
  assert.throws(() => childProcess.fork('/nonexistent.js'), /extension host is disposed/)
})
