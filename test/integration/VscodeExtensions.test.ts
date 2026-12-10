// Loads the real VS Code html, css and typescript extensions (downloaded from
// Open VSX) into the extension host, without Lvce Editor.
import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { paths } from '../../scripts/Config.ts'
import { downloadVscodeExtensions } from '../../scripts/downloadVscodeExtensions.ts'
import { ExtensionHost, installVscodeModule } from '../../src/host/ExtensionHost.ts'
import { provideCompletions, provideDiagnostics, provideHover } from '../../src/host/LanguageFeatures.ts'

let host: ExtensionHost
let workspace: string

before(async () => {
  await downloadVscodeExtensions()
  workspace = await mkdtemp(join(tmpdir(), 'vscode-extension-host-test-'))
  host = new ExtensionHost({ extensionsPath: paths.vscodeExtensions, workspaceFolder: workspace })
  installVscodeModule(host)
  await host.start()
})

after(async () => {
  await host?.dispose()
  await rm(workspace, { force: true, recursive: true })
})

const createFile = async (name: string, text: string): Promise<string> => {
  const path = join(workspace, name)
  await writeFile(path, text)
  return pathToFileURL(path).href
}

test('html completions', async () => {
  const text = '<html>\n<body>\n<di'
  const uri = await createFile('index.html', text)
  const items = await provideCompletions(host, uri, 'html', text, text.length)
  const div = items.find((item) => item.label === 'div')
  assert.ok(div, 'expected a div completion')
  assert.deepEqual(div.replacementRange, { endOffset: text.length, startOffset: text.length - 2 })
})

test('css completions and diagnostics', async () => {
  const text = 'body {\n  backgr'
  const uri = await createFile('style.css', text)
  const items = await provideCompletions(host, uri, 'css', text, text.length)
  assert.ok(items.some((item) => item.label === 'background-color'))
  const invalid = 'body {\n  color: ;\n}\n'
  const diagnostics = await provideDiagnostics(host, await createFile('invalid.css', invalid), 'css', invalid)
  assert.deepEqual(
    diagnostics.map(({ message, rowIndex, type }) => ({ message, rowIndex, type })),
    [{ message: 'property value expected', rowIndex: 1, type: 'error' }],
  )
})

test('typescript completions and diagnostics', { timeout: 120_000 }, async () => {
  const text = 'const message = "hello"\nmessage.toUpp'
  const uri = await createFile('main.ts', text)
  const items = await provideCompletions(host, uri, 'typescript', text, text.length)
  assert.ok(items.some((item) => item.label === 'toUpperCase'))
  const hover = await provideHover(host, uri, 'typescript', text, text.indexOf('message') + 1)
  assert.match(hover?.documentation || '', /const message: "hello"/)
  const invalid = 'export const count: number = "one"\n'
  const diagnostics = await provideDiagnostics(host, await createFile('invalid.ts', invalid), 'typescript', invalid)
  assert.deepEqual(diagnostics, [
    {
      code: 2322,
      columnIndex: 13,
      endColumnIndex: 18,
      endRowIndex: 0,
      message: "Type 'string' is not assignable to type 'number'.",
      rowIndex: 0,
      source: 'ts',
      type: 'error',
    },
  ])
  assert.deepEqual([...host.missingApi], [])
})
