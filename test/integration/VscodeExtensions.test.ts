// Loads the real VS Code extensions (downloaded from Open VSX) into the
// extension host, without Lvce Editor.
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { after, before, test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { paths } from '../../scripts/Config.ts'
import { downloadVscodeExtensions } from '../../scripts/downloadVscodeExtensions.ts'
import { defaultSettings } from '../../src/host/CommandMap.ts'
import { ExtensionHost, installVscodeModule } from '../../src/host/ExtensionHost.ts'
import { provideCompletions, provideDiagnostics, provideHover } from '../../src/host/LanguageFeatures.ts'
import { describeLiveResources, trackResources } from './ResourceTracker.ts'

let host: ExtensionHost
let workspace: string
let storage: string

before(async () => {
  trackResources()
  await downloadVscodeExtensions()
  workspace = await mkdtemp(join(tmpdir(), 'vscode-extension-host-test-'))
  storage = await mkdtemp(join(tmpdir(), 'vscode-extension-host-storage-'))
  // Claude Code and Codex keep sign-in state and lock files in these
  // directories (by default ~/.claude and ~/.codex): start signed out, without
  // touching the user's real ones.
  process.env.CLAUDE_CONFIG_DIR = join(storage, 'claude')
  process.env.CODEX_HOME = join(storage, 'codex')
  await mkdir(process.env.CLAUDE_CONFIG_DIR)
  await mkdir(process.env.CODEX_HOME)
  for (const key of [
    'ANTHROPIC_API_KEY',
    'ANTHROPIC_AUTH_TOKEN',
    'CLAUDE_CODE_OAUTH_TOKEN',
    'OPENAI_API_KEY',
    'CODEX_API_KEY',
  ]) {
    delete process.env[key]
  }
  host = new ExtensionHost({
    extensionsPath: paths.vscodeExtensions,
    settings: defaultSettings,
    // A fresh storage directory, like a first start, so that state of earlier runs cannot hide problems.
    storagePath: storage,
    workspaceFolder: workspace,
  })
  installVscodeModule(host)
  await host.start()
})

// After dispose, nothing started by the extensions may keep this process
// alive. Otherwise report what is still open and fail instead of hanging.
const exitTimeout = 30_000

const describeHandle = (handle: any): string => {
  const name = handle?.constructor?.name || typeof handle
  if (handle?.spawnargs) {
    return `${name} pid=${handle.pid} ${handle.spawnargs.join(' ')}`
  }
  if (name === 'Socket' && (handle.remoteAddress || handle.localAddress)) {
    return `${name} ${handle.localAddress}:${handle.localPort} -> ${handle.remoteAddress}:${handle.remotePort}`
  }
  if (typeof handle?.fd === 'number') {
    return `${name} fd=${handle.fd}`
  }
  return name
}

after(async () => {
  await host?.dispose()
  await rm(workspace, { force: true, recursive: true })
  await rm(storage, { force: true, recursive: true })
  setTimeout(() => {
    const handles = (process as any)._getActiveHandles() as unknown[]
    console.error(
      `The extension host did not release all resources ${exitTimeout}ms after dispose:\n` +
        `resources: ${process.getActiveResourcesInfo().join(', ')}\n` +
        handles.map((handle) => `  ${describeHandle(handle)}`).join('\n') +
        `\n${describeLiveResources().join('\n\n')}`,
    )
    process.exit(1)
  }, exitTimeout).unref()
})

const createFile = async (name: string, text: string): Promise<string> => {
  const path = join(workspace, name)
  await mkdir(dirname(path), { recursive: true })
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

test('scss and less completions, diagnostics and hover (vscode.css-language-features)', async () => {
  for (const languageId of ['scss', 'less']) {
    const text = '.card {\n  .title {\n    backgr'
    const uri = await createFile(`style.${languageId}`, text)
    const items = await provideCompletions(host, uri, languageId, text, text.length)
    assert.ok(labels(items).includes('background-color'), `expected ${languageId} completions`)
    const invalid = '.card {\n  color: ;\n}\n'
    const diagnostics = await provideDiagnostics(
      host,
      await createFile(`invalid.${languageId}`, invalid),
      languageId,
      invalid,
    )
    assert.deepEqual(
      diagnostics.map(({ message, rowIndex, type }) => ({ message, rowIndex, type })),
      [{ message: 'property value expected', rowIndex: 1, type: 'error' }],
    )
    const hover = await provideHover(host, await createFile(`hover.${languageId}`, invalid), languageId, invalid, 12)
    assert.match(hover?.documentation || '', /Sets the color of an element/)
  }
})

test(
  'tsx and jsonc (vscode.typescript-language-features, vscode.json-language-features)',
  { timeout: 120_000 },
  async () => {
    const tsx = 'const text = "abc"\ntext.toUpp'
    const tsxUri = await createFile('App.tsx', tsx)
    const items = await eventually(
      () => provideCompletions(host, tsxUri, 'typescriptreact', tsx, tsx.length),
      (result) => labels(result).includes('toUpperCase'),
    )
    assert.ok(labels(items).includes('toUpperCase'))
    const jsonc = '{\n  // comments are allowed in jsonc\n  "a": 1\n  "b": 2\n}\n'
    const diagnostics = await provideDiagnostics(host, await createFile('settings.jsonc', jsonc), 'jsonc', jsonc)
    assert.deepEqual(
      diagnostics.map(({ message, rowIndex, type }) => ({ message, rowIndex, type })),
      [{ message: 'Expected comma', rowIndex: 3, type: 'error' }],
    )
  },
)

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
})

// Some language servers answer the first request before they have analyzed
// the document, like they do in VS Code.
const eventually = async <T>(fn: () => Promise<T>, isDone: (value: T) => boolean, timeout = 30_000): Promise<T> => {
  const deadline = Date.now() + timeout
  while (true) {
    const value = await fn()
    if (isDone(value) || Date.now() > deadline) {
      return value
    }
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
}

const labels = (items: readonly { label: string }[]): string[] => items.map((item) => item.label)

test('json diagnostics and schema completions (vscode.json-language-features)', async () => {
  const invalid = '{\n  "a": 1\n  "b": 2\n}\n'
  const diagnostics = await provideDiagnostics(host, await createFile('invalid.json', invalid), 'json', invalid)
  assert.deepEqual(
    diagnostics.map(({ message, rowIndex, type }) => ({ message, rowIndex, type })),
    [{ message: 'Expected comma', rowIndex: 2, type: 'error' }],
  )
  await createFile(
    'schema.json',
    JSON.stringify({ properties: { name: { type: 'string' }, version: { type: 'string' } }, type: 'object' }),
  )
  const text = '{\n  "$schema": "./schema.json",\n  "'
  const items = await provideCompletions(host, await createFile('config.json', text), 'json', text, text.length)
  assert.deepEqual(labels(items).sort(), ['name', 'version'])
})

test('php completions and hover (vscode.php-language-features)', async () => {
  const text = '<?php\narray_ma'
  const uri = await createFile('index.php', text)
  assert.ok(labels(await provideCompletions(host, uri, 'php', text, text.length)).includes('array_map'))
  const call = '<?php\nstrlen("a");'
  const hover = await provideHover(host, await createFile('hover.php', call), 'php', call, call.indexOf('strlen') + 2)
  assert.match(hover?.documentation || '', /Get string length/)
})

test('emmet abbreviations (vscode.emmet)', async () => {
  const text = '<body>\nul>li'
  const items = await provideCompletions(host, await createFile('emmet.html', text), 'html', text, text.length)
  const item = items.find((candidate) => candidate.label === 'ul>li')
  assert.ok(item, 'expected an ul>li abbreviation')
  assert.equal(item.snippet, '<ul>\n\t<li></li>\n</ul>')
})

test('yaml diagnostics (redhat.vscode-yaml)', async () => {
  const text = 'name: one\nname: two\n'
  const diagnostics = await provideDiagnostics(host, await createFile('config.yaml', text), 'yaml', text)
  assert.deepEqual(
    diagnostics.map(({ message, rowIndex, type }) => ({ message, rowIndex, type })),
    [{ message: 'Map keys must be unique', rowIndex: 1, type: 'error' }],
  )
})

test('markdown diagnostics (DavidAnson.vscode-markdownlint)', async () => {
  const text = '# Title\n\n### Skipped level\n'
  const diagnostics = await provideDiagnostics(host, await createFile('README.md', text), 'markdown', text)
  assert.deepEqual(
    diagnostics.map(({ code, rowIndex, type }) => ({ code, rowIndex, type })),
    [{ code: 'MD001', rowIndex: 2, type: 'warning' }],
  )
})

test('python diagnostics, completions and hover (ms-pyright.pyright)', { timeout: 120_000 }, async () => {
  const invalid = 'count: int = "one"\n'
  const diagnostics = await provideDiagnostics(host, await createFile('invalid.py', invalid), 'python', invalid)
  assert.deepEqual(
    diagnostics.map(({ code, rowIndex, type }) => ({ code, rowIndex, type })),
    [{ code: 'reportAssignmentType', rowIndex: 0, type: 'error' }],
  )
  const text = 'import os\nos.getcw'
  const uri = await createFile('main.py', text)
  const items = await eventually(
    () => provideCompletions(host, uri, 'python', text, text.length),
    (result) => labels(result).includes('getcwd'),
  )
  assert.ok(labels(items).includes('getcwd'))
  const hover = await provideHover(host, uri, 'python', text, text.indexOf('os') + 1)
  assert.match(hover?.documentation || '', /\(module\) os/)
})

test('toml diagnostics (tamasfe.even-better-toml)', async () => {
  const text = '[package]\nname = "one"\nname = "two"\n'
  const diagnostics = await provideDiagnostics(host, await createFile('Cargo.toml', text), 'toml', text)
  assert.deepEqual(
    diagnostics.map(({ message, rowIndex, type }) => ({ message, rowIndex, type })),
    [
      { message: 'conflicting keys', rowIndex: 2, type: 'error' },
      { message: 'conflicting keys', rowIndex: 1, type: 'hint' },
    ],
  )
})

test('shell script completions (mads-hartmann.bash-ide-vscode)', async () => {
  const text = '#!/bin/bash\nech'
  const uri = await createFile('build.sh', text)
  const items = await eventually(
    () => provideCompletions(host, uri, 'shellscript', text, text.length),
    (result) => labels(result).includes('echo'),
  )
  assert.ok(labels(items).includes('echo'))
})

test('editorconfig completions (EditorConfig.EditorConfig)', async () => {
  const text = 'root = true\n\n[*]\nindent_st'
  const items = await provideCompletions(
    host,
    await createFile('.editorconfig', text),
    'editorconfig',
    text,
    text.length,
  )
  const item = items.find((candidate) => candidate.label === 'indent_style')
  assert.ok(item, 'expected an indent_style completion')
  assert.equal(item.snippet, 'indent_style = ')
})

test('path completions (christian-kohler.path-intellisense)', async () => {
  await createFile('docs/guide.md', '# Guide\n')
  const text = 'readme: "./docs/'
  const items = await provideCompletions(host, await createFile('paths.yaml', text), 'yaml', text, text.length)
  assert.ok(labels(items).includes('guide.md'))
})

test('emoji completions (bierner.emojisense)', async () => {
  const text = 'Launch :rock'
  const items = await provideCompletions(host, await createFile('emoji.md', text), 'markdown', text, text.length)
  const item = items.find((candidate) => candidate.label === '::rocket 🚀')
  assert.ok(item, 'expected a rocket completion')
  assert.equal(item.snippet, ':rocket:')
})

test('claude code and codex activate and provide their chat views', async () => {
  assert.equal(host.isActive('Anthropic.claude-code'), true)
  assert.equal(host.isActive('openai.chatgpt'), true)
  for (const viewId of ['claudeVSCodeSidebar', 'chatgpt.sidebarView']) {
    // Codex opens its view with `workbench.view.extension.<container>` and `<view>.focus`.
    assert.equal(await host.showWebviewView(viewId), true, viewId)
    const view = host.webviewViews.get(viewId)
    assert.ok(view, viewId)
    assert.equal(view.options.enableScripts, true, viewId)
    assert.match(view.html, /<script/, viewId)
    // The extensions load their webview scripts from their own directory through asWebviewUri.
    assert.ok(view.html.includes(`${host.webviews.getPanelUrl(view)}file/`), viewId)
    // Like closing the view. Codex then stops waiting for its renderer, which
    // no frame loads here; otherwise it reports a timeout 30 s later.
    host.webviews.disposePanel(view)
    assert.equal(host.webviewViews.has(viewId), false, viewId)
  }
  // Codex starts its bundled CLI (`codex app-server`), which needs its executable bit.
  assert.ok(
    host.logs.some((line) => line.includes('[CodexMcpConnection] Initialize received')),
    'codex app-server started',
  )
})

test('no extension used an unimplemented vscode API', () => {
  assert.deepEqual([...host.missingApi], [])
})
