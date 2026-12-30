import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { readExtensions } from '../packages/vscode-ext-host/src/Extensions.ts'

test('reads snippets and word patterns of extensions', async () => {
  const root = await mkdtemp(join(tmpdir(), 'extensions-test-'))
  const write = (path: string, content: string) => writeFile(join(root, 'a.b', path), content)
  try {
    await mkdir(join(root, 'a.b'), { recursive: true })
    const languages = [
      { configuration: './a.json', id: 'a' },
      { configuration: './b.json', id: 'b' },
      { configuration: './missing.json', id: 'c' },
      { id: 'd' },
    ]
    const snippets = [
      { language: 'a', path: './snippets.json' },
      { language: 'b', path: './snippets.json' },
    ]
    await write('package.json', JSON.stringify({ contributes: { languages, snippets }, displayName: '%name%' }))
    await write('package.nls.json', '{ "name": "Name" }')
    await write('a.json', '{\n  // a comment\n  "wordPattern": "[@a-z]+",\n}\n')
    await write('b.json', '{ "wordPattern": { "pattern": "[A-Z]+", "flags": "i" } }')
    await write('snippets.json', '{ "Loop": { "prefix": ["for", "loop"], "body": ["for {", "}"] }, "None": {} }')
    const [extension] = await readExtensions(root)
    assert.equal(extension.manifest.displayName, 'Name')
    assert.deepEqual(extension.wordDefinitions, [
      { languageId: 'a', regexFlags: '', regexSource: '[@a-z]+' },
      { languageId: 'b', regexFlags: 'i', regexSource: '[A-Z]+' },
    ])
    assert.deepEqual(extension.snippets, [
      { body: 'for {\n}', description: 'Loop', languageIds: ['a', 'b'], prefixes: ['for', 'loop'] },
    ])
  } finally {
    await rm(root, { force: true, recursive: true })
  }
})
