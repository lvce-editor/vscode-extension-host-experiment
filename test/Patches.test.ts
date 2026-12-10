import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { applyPatches, createPatches, registerStaticFiles } from '../scripts/Patches.ts'

const createFixture = async () => {
  const root = await mkdtemp(join(tmpdir(), 'patches-test-'))
  await mkdir(join(root, 'packages/main-process/dist'), { recursive: true })
  await mkdir(join(root, 'packages/shared-process/src/parts/Platform'), { recursive: true })
  await mkdir(join(root, 'packages/shared-process/dist-startup'), { recursive: true })
  await writeFile(join(root, 'packages/main-process/dist/mainProcessMain.js'), "const applicationName = 'lvce';\n")
  await writeFile(
    join(root, 'packages/shared-process/src/parts/Platform/Platform.js'),
    "export const applicationName = 'lvce'\n",
  )
  await writeFile(join(root, 'packages/shared-process/dist-startup/chunk-ABC.js'), 'var applicationName = "lvce";\n')
  await writeFile(join(root, 'packages/shared-process/dist-startup/chunk-DEF.js'), 'var other = 1;\n')
  await writeFile(join(root, 'package.json'), '{\n  "productName": "Lvce Editor"\n}\n')
  return root
}

test('applies all patches', async () => {
  const root = await createFixture()
  try {
    const results = await applyPatches(root, createPatches('lvce-test'))
    assert.equal(results.length, 4)
    assert.equal(
      await readFile(join(root, 'packages/shared-process/dist-startup/chunk-ABC.js'), 'utf8'),
      'var applicationName = "lvce-test";\n',
    )
    assert.equal(
      await readFile(join(root, 'packages/main-process/dist/mainProcessMain.js'), 'utf8'),
      "const applicationName = 'lvce-test';\n",
    )
  } finally {
    await rm(root, { force: true, recursive: true })
  }
})

test('fails when a patch target is missing', async () => {
  const root = await createFixture()
  try {
    await writeFile(join(root, 'packages/main-process/dist/mainProcessMain.js'), "const applicationName = 'renamed';\n")
    await assert.rejects(
      applyPatches(root, createPatches('lvce-test')),
      /main process application name.*matched 0 times/,
    )
  } finally {
    await rm(root, { force: true, recursive: true })
  }
})

test('registers static files with the headers of a reference extension', () => {
  const config = {
    files: {
      '/abc/extensions/builtin.git/dist/gitMain.js': 10,
      '/abc/extensions/builtin.git/extension.json': 3,
    },
    headers: [],
  }
  const result = registerStaticFiles(config, 'abc', 'builtin.test', ['extension.json', 'dist/main.js'])
  assert.equal(result.files['/abc/extensions/builtin.test/extension.json'], 3)
  assert.equal(result.files['/abc/extensions/builtin.test/dist/main.js'], 10)
  assert.throws(() => registerStaticFiles(result, 'abc', 'builtin.test', ['extension.json']), /already registered/)
})
