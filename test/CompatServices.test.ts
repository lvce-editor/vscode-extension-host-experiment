import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { findFiles } from '../packages/vscode-ext-host/src/FileSearch.ts'
import { createServices } from '../packages/vscode-ext-host/src/Services.ts'

const createFolder = async (context: TestContext, files: readonly string[]): Promise<string> => {
  const folder = await mkdtemp(join(tmpdir(), 'compat-services-'))
  context.after(() => rm(folder, { recursive: true }))
  for (const file of files) {
    await mkdir(join(folder, file, '..'), { recursive: true })
    await writeFile(join(folder, file), file)
  }
  return folder
}

test('finds files without the excluded ones', async (context) => {
  const folder = await createFolder(context, ['a.css', 'src/b.css', 'src/c.ts', 'dist/d.css', 'node_modules/x/e.css'])
  const find = async (include: string, options = {}) => {
    const files = await findFiles({ folder, include, ...options })
    return files.map((file) => file.slice(folder.length + 1)).sort()
  }
  assert.deepEqual(await find('**/*.css'), ['a.css', 'dist/d.css', 'src/b.css'])
  assert.deepEqual(await find('**/*.css', { excludes: ['dist'] }), ['a.css', 'src/b.css'])
  assert.equal((await find('**/*.css', { maxResults: 1 })).length, 1)
  assert.deepEqual(await find('**/*.css', { maxResults: 0 }), [])
})

test('returns file results and the kind of an error as data', async (context) => {
  const folder = await createFolder(context, ['a.css'])
  const services = createServices(folder)
  assert.deepEqual(await services['Services.readDirectory'](folder), { value: [['a.css', 1]] })
  const { value } = (await services['Services.readFile'](join(folder, 'a.css'))) as { value: Uint8Array }
  assert.equal(new TextDecoder().decode(value), 'a.css')
  const { error } = (await services['Services.stat'](join(folder, 'missing'))) as { error: { name: string } }
  assert.equal(error.name, 'EntryNotFound')
})
