import { type ExtensionSuite, icons } from '../ExtensionSuite.ts'

export const suite: ExtensionSuite = {
  id: 'vscode-icons-team.vscode-icons',
  version: '13.0.0',
  sha256: '89aa767f87f09dc966efe2e70bed20321d5cb5b2f43fd413598fb6913a9f99c5',
  tests: [
    icons('has icons for web files', 'vscode-icons', {
      'a.js': '/file_type_js.svg',
      'a.ts': '/file_type_typescript.svg',
      'a.html': '/file_type_html.svg',
      'a.css': '/file_type_css.svg',
    }),
    icons('has icons for scripting languages', 'vscode-icons', {
      'a.py': '/file_type_python.svg',
      'a.rb': '/file_type_ruby.svg',
      'a.php': '/file_type_php.svg',
      'a.sh': '/file_type_shell.svg',
    }),
    icons('has icons for compiled languages', 'vscode-icons', {
      'a.rs': '/file_type_rust.svg',
      'a.go': '/file_type_go.svg',
      'a.java': '/file_type_java.svg',
      'a.cpp': '/file_type_cpp.svg',
    }),
    icons('has icons for data files', 'vscode-icons', {
      'a.json': '/file_type_json.svg',
      'a.yml': '/file_type_yaml.svg',
      'a.xml': '/file_type_xml.svg',
      'a.sql': '/file_type_sql.svg',
    }),
    icons('has icons for component files', 'vscode-icons', {
      'a.vue': '/file_type_vue.svg',
      'a.svelte': '/file_type_svelte.svg',
    }),
    icons('has icons for documents and archives', 'vscode-icons', {
      'a.md': '/file_type_markdown.svg',
      'a.pdf': '/file_type_pdf.svg',
      'a.zip': '/file_type_zip.svg',
    }),
    icons('has icons for files of package managers', 'vscode-icons', {
      'package.json': '/file_type_npm.svg',
      'yarn.lock': '/file_type_yarn.svg',
    }),
    icons('has icons for configuration files', 'vscode-icons', {
      'tsconfig.json': '/file_type_tsconfig.svg',
      '.gitignore': '/file_type_git.svg',
      '.editorconfig': '/file_type_editorconfig.svg',
      'vite.config.ts': '/file_type_vite.svg',
    }),
    icons('has icons for source folders', 'vscode-icons', {
      'src/': '/folder_type_src.svg',
      'test/': '/folder_type_test.svg',
      'dist/': '/folder_type_dist.svg',
    }),
    icons('has icons for other folders', 'vscode-icons', {
      'docs/': '/folder_type_docs.svg',
      'images/': '/folder_type_images.svg',
      'scripts/': '/folder_type_script.svg',
      'public/': '/folder_type_public.svg',
    }),
    icons('has icons for folders of tools', 'vscode-icons', {
      '.github/': '/folder_type_github.svg',
      '.vscode/': '/folder_type_vscode.svg',
    }),
    icons('has icons for unknown files and folders', 'vscode-icons', {
      'a.qqq': '/default_file.svg',
      'qqq/': '/default_folder.svg',
    }),
    icons(
      'has icons for expanded folders',
      'vscode-icons',
      { 'src/': '/folder_type_src_opened.svg' },
      { expanded: 'src' },
    ),
  ],
}
