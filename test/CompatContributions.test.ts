import assert from 'node:assert/strict'
import { test } from 'node:test'
import { convertColorTheme, mergeColorThemes } from '../packages/vscode-compat-bridge/src/ColorTheme.ts'
import { createExtensionContributions, renderConfig } from '../packages/vscode-compat-bridge/src/Config.ts'
import { getCommands, getLanguages, needsStartup } from '../packages/vscode-compat-bridge/src/Contributions.ts'
import { convertIconTheme } from '../packages/vscode-compat-bridge/src/IconTheme.ts'
import { createManifest } from '../packages/vscode-compat-bridge/src/Manifest.ts'

test('takes the commands of the command palette from the manifests', () => {
  const contributes = {
    commands: [
      { category: 'Sort', command: 'a', title: 'Lines' },
      { command: 'b', title: { original: 'B', value: 'Localized' } },
      { command: 'hidden', title: 'Hidden' },
      { command: 'a', title: 'Twice' },
    ],
    menus: { commandPalette: [{ command: 'hidden', when: 'false' }] },
  }
  assert.deepEqual(getCommands([{ contributes }, {}]), [
    { id: 'a', label: 'Twice' },
    { id: 'b', label: 'Localized' },
  ])
})

test('contributes only languages of files that Lvce Editor does not know', () => {
  const contributes = {
    languages: [
      { extensions: ['.typ'], id: 'typst' },
      { extensions: ['.js'], id: 'javascript' },
      { extensions: ['.lua'], id: 'luau' },
    ],
  }
  const languages = getLanguages([{ contributes }])
  assert.deepEqual(
    languages.find(({ id }) => id === 'typst'),
    { extensions: ['.typ'], id: 'typst' },
  )
  assert.equal(
    languages.some(({ id }) => id === 'javascript'),
    false,
  )
  // The extension's language wins over VS Code's own one.
  assert.deepEqual(
    languages.filter(({ extensions }) => extensions?.includes('.lua')).map(({ id }) => id),
    ['luau'],
  )
})

test('starts the host with the app if an extension asks for it', () => {
  assert.equal(needsStartup([{ activationEvents: ['onLanguage:css'] }]), false)
  assert.equal(needsStartup([{}, { activationEvents: ['onStartupFinished'] }]), true)
  assert.equal(needsStartup([{ activationEvents: ['*'] }]), true)
})

test('creates the manifest of an app with one extension', () => {
  const manifest = {
    activationEvents: ['*'],
    contributes: { commands: [{ command: 'a', title: 'A' }], languages: [{ extensions: ['.typ'], id: 'typst' }] },
  }
  const contributions = createExtensionContributions([manifest])
  const theme = { id: 'dark', label: 'Dark', path: 'themes/color-0.json' }
  const result = createManifest('builtin.test', contributions, { colorThemes: [theme], iconThemes: [] })
  assert.deepEqual(result.commands, [{ id: 'a', label: 'A' }])
  assert.deepEqual(result.colorThemes, [theme])
  assert.equal(result.iconThemes, undefined)
  for (const event of ['onCommand:a', 'onStatusBarItem', 'onDefinition:typst', 'onCompletion:javascript']) {
    assert.ok(result.activation.includes(event), event)
  }
  assert.match(renderConfig(contributions.config), /^export const config = \{\n/)
})

test('converts a color theme', () => {
  const theme = {
    colors: { 'activityBar.background': '#111111', 'editor.background': '#222222', 'editor.foreground': '#333333' },
    tokenColors: [
      { scope: 'string', settings: { foreground: '#aaaaaa' } },
      { scope: ['comment', 'string.quoted.double.json'], settings: { foreground: '#bbbbbb' } },
      { scope: 'constant, keyword', settings: { foreground: '#cccccc' } },
      { scope: 'keyword', settings: { fontStyle: 'bold' } },
    ],
  }
  const { colors, tokenColors, type } = convertColorTheme(theme, 'dark')
  const tokens = Object.fromEntries(tokenColors.map(({ foreground, name }) => [name, foreground]))
  assert.equal(type, 'dark')
  assert.equal(colors.ActivityBarBackground, '#111111')
  // The side bar has no color of its own.
  assert.equal(colors.SideBarBackground, '#222222')
  assert.equal(tokens.String, '#aaaaaa')
  assert.equal(tokens.JsonPropertyValueString, '#bbbbbb')
  assert.equal(tokens.Numeric, '#cccccc')
  // No rule: the color of the text.
  assert.equal(tokens.TagName, '#333333')
  assert.equal(tokens.Text, '#333333')
})

test('merges a color theme with the one that it includes', () => {
  const base = { colors: { a: '#111111', b: '#222222' }, tokenColors: [{ scope: 'a' }] }
  const merged = mergeColorThemes(base, { colors: { b: '#333333' }, tokenColors: [{ scope: 'b' }] })
  assert.deepEqual(merged.colors, { a: '#111111', b: '#333333' })
  assert.deepEqual(merged.tokenColors, [{ scope: 'a' }, { scope: 'b' }])
})

test('converts an icon theme', () => {
  const theme = {
    file: 'file',
    fileExtensions: { JS: 'js', ts: 'missing' },
    folder: 'folder',
    folderExpanded: 'open',
    folderNames: { src: 'src' },
    iconDefinitions: {
      file: { iconPath: './file.svg' },
      folder: { iconPath: './folder.svg' },
      font: {},
      js: { iconPath: './js.svg' },
      open: { iconPath: './open.svg' },
      src: { iconPath: './src.svg' },
    },
    languageIds: { javascriptreact: 'js' },
  }
  const result = convertIconTheme(theme, (path) => path.replace('./', '/icons/'))
  assert.deepEqual(result.fileExtensions, { js: 'js' })
  assert.deepEqual(result.folderNames, { src: 'src' })
  assert.deepEqual(result.languageIds, { javascriptreact: 'js', jsx: 'js' })
  assert.equal(result.iconDefinitions._file, '/icons/file.svg')
  assert.equal(result.iconDefinitions._folder_open, '/icons/open.svg')
  assert.equal(result.iconDefinitions.font, undefined)
})
