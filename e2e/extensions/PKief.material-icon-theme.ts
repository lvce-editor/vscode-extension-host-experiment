import { type ExtensionSuite, icons } from '../ExtensionSuite.ts'

export const suite: ExtensionSuite = {
  id: 'PKief.material-icon-theme',
  version: '5.41.0',
  sha256: '80dde1f393b9be78f372eab9056ade2333c675dee3f48d43d1dbd081236a97d2',
  tests: [
    icons('has icons for web files', 'material-icon-theme', {
      'a.js': '/javascript.svg',
      'a.ts': '/typescript.svg',
      'a.html': '/html.svg',
      'a.css': '/css.svg',
    }),
    icons('has icons for scripting languages', 'material-icon-theme', {
      'a.py': '/python.svg',
      'a.rb': '/ruby.svg',
      'a.php': '/php.svg',
      'a.sh': '/console.svg',
    }),
    icons('has icons for compiled languages', 'material-icon-theme', {
      'a.rs': '/rust.svg',
      'a.go': '/go.svg',
      'a.java': '/java.svg',
      'a.cpp': '/cpp.svg',
    }),
    icons('has icons for data files', 'material-icon-theme', {
      'a.json': '/json.svg',
      'a.yml': '/yaml.svg',
      'a.xml': '/xml.svg',
      'a.sql': '/database.svg',
    }),
    icons('has icons for component files', 'material-icon-theme', { 'a.vue': '/vue.svg', 'a.svelte': '/svelte.svg' }),
    icons('has icons for documents and archives', 'material-icon-theme', {
      'a.md': '/markdown.svg',
      'a.pdf': '/pdf.svg',
      'a.zip': '/zip.svg',
    }),
    icons('has icons for files of package managers', 'material-icon-theme', {
      'package.json': '/nodejs.svg',
      'yarn.lock': '/yarn.svg',
    }),
    icons('has icons for configuration files', 'material-icon-theme', {
      'tsconfig.json': '/tsconfig.svg',
      '.gitignore': '/git.svg',
      '.editorconfig': '/editorconfig.svg',
      'vite.config.ts': '/vite.svg',
    }),
    icons('has icons for source folders', 'material-icon-theme', {
      'src/': '/folder-src.svg',
      'test/': '/folder-test.svg',
      'dist/': '/folder-dist.svg',
    }),
    icons('has icons for other folders', 'material-icon-theme', {
      'docs/': '/folder-docs.svg',
      'images/': '/folder-images.svg',
      'scripts/': '/folder-scripts.svg',
      'public/': '/folder-public.svg',
    }),
    icons('has icons for folders of tools', 'material-icon-theme', {
      '.github/': '/folder-github.svg',
      '.vscode/': '/folder-vscode.svg',
    }),
    icons('has icons for unknown files and folders', 'material-icon-theme', {
      'a.qqq': '/file.svg',
      'qqq/': '/folder.svg',
    }),
    icons(
      'has icons for expanded folders',
      'material-icon-theme',
      { 'src/': '/folder-src-open.svg' },
      { expanded: 'src' },
    ),
  ],
}
