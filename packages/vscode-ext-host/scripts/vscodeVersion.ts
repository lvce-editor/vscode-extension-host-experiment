// The VS Code release whose extension host runs unmodified. The protocol definitions
// come from the same commit. In its own file, because CI caches the built host by the
// content of this directory.
export const vscode = {
  commit: '53e22f8aa5946d286eab3a97b26de88053d9d44e',
  repository: 'https://github.com/microsoft/vscode.git',
  version: '1.152.0',
}
