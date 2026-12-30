import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { download } from '../scripts/Download.ts'

const content = 'content'
const sha256 = createHash('sha256').update(content).digest('hex')

const setup = async (context: TestContext) => {
  const directory = await mkdtemp(join(tmpdir(), 'download-test-'))
  let requests = 0
  const server = createServer((_request, response) => {
    requests++
    response.end(content)
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  context.after(async () => {
    server.close()
    await rm(directory, { recursive: true })
  })
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/file`
  return { getRequests: () => requests, path: join(directory, 'file'), url }
}

test('downloads a file once', async (context) => {
  const { getRequests, path, url } = await setup(context)
  await download(url, path, sha256)
  await download(url, path, sha256)
  assert.equal(await readFile(path, 'utf8'), content)
  assert.equal(getRequests(), 1)
})

test('downloads again when the cached file has another hash', async (context) => {
  const { getRequests, path, url } = await setup(context)
  await writeFile(path, 'damaged')
  await download(url, path, sha256)
  assert.equal(await readFile(path, 'utf8'), content)
  assert.equal(getRequests(), 1)
})

test('rejects a download with another hash', async (context) => {
  const { path, url } = await setup(context)
  await assert.rejects(download(url, path, '0'.repeat(64)), /Checksum mismatch/)
  await assert.rejects(readFile(path))
})
