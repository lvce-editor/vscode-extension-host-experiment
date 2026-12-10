// Languages for which the bridge registers Lvce Editor providers. Keep in sync
// with extension/extension.json (checked by test/ExtensionManifest.test.ts).
export const completionLanguages = [
  'html',
  'css',
  'scss',
  'less',
  'typescript',
  'typescriptreact',
  'javascript',
  'json',
  'jsonc',
  'php',
  'markdown',
  'yaml',
  'toml',
  'python',
  'shellscript',
  'editorconfig',
]

export const diagnosticLanguages = [
  'css',
  'scss',
  'less',
  'typescript',
  'typescriptreact',
  'javascript',
  'json',
  'jsonc',
  'yaml',
  'markdown',
  'toml',
  'python',
]

export const hoverLanguages = [
  'html',
  'css',
  'scss',
  'less',
  'typescript',
  'typescriptreact',
  'javascript',
  'json',
  'jsonc',
  'php',
  'yaml',
  'toml',
  'python',
  'shellscript',
]

// Languages that Lvce Editor does not know yet. The bridge contributes them.
export const contributedLanguages = [{ extensions: ['.php'], id: 'php' }]
