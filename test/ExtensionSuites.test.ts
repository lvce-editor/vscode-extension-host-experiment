import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseMarkedText } from '../e2e/ExtensionSuite.ts'
import { getExternalInterfaces } from '../e2e/Offline.ts'
import { getVsixFileName } from '../scripts/Config.ts'
import { getSuiteExtensions, getSuiteIds, loadSuite, loadSuites } from '../scripts/extensionSuites.ts'
import { getUnpinnedFiles } from '../scripts/pruneDownloads.ts'

test('every suite has 10 to 20 tests with different names', async () => {
  const suites = await loadSuites()
  assert.ok(suites.length >= 50)
  for (const { id, tests } of suites) {
    assert.ok(tests.length >= 10 && tests.length <= 20, `${id} has ${tests.length} tests`)
    const names = tests.map(({ name }) => name)
    assert.deepEqual(
      names.filter((name, index) => names.indexOf(name) !== index),
      [],
      id,
    )
  }
})

test('every suite pins its extension and has its id as file name', async () => {
  for (const id of await getSuiteIds()) {
    const suite = await loadSuite(id)
    assert.equal(suite.id, id)
    for (const extension of getSuiteExtensions(suite)) {
      assert.match(extension.sha256, /^[0-9a-f]{64}$/, id)
      assert.match(extension.version, /^\d+(\.\d+)+$/, id)
    }
  }
})

test('names the suite that does not exist', async () => {
  await assert.rejects(loadSuite('a.b'), /No e2e suite for "a\.b"/)
})

test('keeps the downloads of the suites', async () => {
  const extensions = (await loadSuites()).flatMap(getSuiteExtensions)
  const fileNames = extensions.map(getVsixFileName)
  assert.deepEqual(getUnpinnedFiles([...fileNames, 'old.vsix'], extensions), ['old.vsix'])
})

test('reads the marks of cursor and selection', () => {
  assert.deepEqual(parseMarkedText('ab‸c'), { endOffset: 2, startOffset: 2, text: 'abc' })
  assert.deepEqual(parseMarkedText('a«bc»d'), { endOffset: 3, startOffset: 1, text: 'abcd' })
  assert.deepEqual(parseMarkedText('abc'), { endOffset: 0, startOffset: 0, text: 'abc' })
})

test('notices interfaces that reach the network', () => {
  const address = { address: '', cidr: null, family: 'IPv4', mac: '', netmask: '' } as const
  assert.deepEqual(
    getExternalInterfaces({ eth0: [{ ...address, internal: false }], lo: [{ ...address, internal: true }] }),
    ['eth0'],
  )
})
