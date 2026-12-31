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
  await mkdir(join(root, 'static/abc/packages/editor-worker/dist'), { recursive: true })
  await writeFile(
    join(root, 'static/abc/packages/editor-worker/dist/editorWorkerMain.js'),
    '    widgets: a ? b : closeWidgetsMaybe(editor.widgets || [])\n  };\n  if (!editor.modified) {}\n',
  )
  await mkdir(join(root, 'static/abc/packages/renderer-worker/dist'), { recursive: true })
  await writeFile(
    join(root, 'static/abc/packages/renderer-worker/dist/rendererWorkerMain.js'),
    '[{path:"/packages/editor-worker/dist/editorWorkerMain.js",preloadId:"editorWorker",create:a}]\n',
  )
  await mkdir(join(root, 'static/abc/packages/completion-worker/dist'), { recursive: true })
  await writeFile(
    join(root, 'static/abc/packages/completion-worker/dist/completionWorkerMain.js'),
    `  if (word === EmptyString$1) {
    return completionItems.map(addEmptyMatch);
    const result = fuzzySearch(word, label);
  return getWordAtOffset(editorUid);
        if (label.toLowerCase().startsWith(word.toLowerCase())) {
`,
  )
  await writeFile(join(root, 'package.json'), '{\n  "productName": "Lvce Editor"\n}\n')
  return root
}

test('applies all patches', async () => {
  const root = await createFixture()
  try {
    const results = await applyPatches(root, createPatches('lvce-test', 'abc'))
    assert.equal(results.length, 10)
    assert.equal(
      await readFile(join(root, 'packages/shared-process/dist-startup/chunk-ABC.js'), 'utf8'),
      'var applicationName = "lvce-test";\n',
    )
    assert.equal(
      await readFile(join(root, 'packages/main-process/dist/mainProcessMain.js'), 'utf8'),
      "const applicationName = 'lvce-test';\n",
    )
    assert.match(
      await readFile(join(root, 'static/abc/packages/editor-worker/dist/editorWorkerMain.js'), 'utf8'),
      /widget\.id === SourceAction\$1/,
    )
    // The app must not run the unpatched copy of the editor worker.
    assert.equal(
      await readFile(join(root, 'static/abc/packages/renderer-worker/dist/rendererWorkerMain.js'), 'utf8'),
      '[{path:"/unused/editorWorkerMain.js",preloadId:"editorWorker",create:a}]\n',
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
      applyPatches(root, createPatches('lvce-test', 'abc')),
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
