// Pinned inputs of the experiment. Downloads are verified against these hashes.
import { fileURLToPath } from 'node:url'

export const root = fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, '')

export const lvce = {
  version: 'v0.129.12',
  assetName: 'lvce-v0.129.12_amd64.deb',
  sha256: '4dec34772fbbc78d08492c7c1735c409bc2ad6f63f389c3d956489d73eb1c0f9',
}

export const getLvceDownloadUrl = (): string => {
  return `https://github.com/lvce-editor/lvce-editor/releases/download/${lvce.version}/${lvce.assetName}`
}

// VS Code's built-in language extensions, as published to Open VSX from the
// MIT-licensed Code - OSS sources.
export const vscodeExtensions = [
  {
    id: 'vscode.html-language-features',
    version: '1.95.3',
    sha256: '1968c387c20036da0636c45a00863d4a4be980033870bfde864e6e097b033b12',
  },
  {
    id: 'vscode.css-language-features',
    version: '1.95.3',
    sha256: 'd4352f98bcffb5f27f4efabe797f9ce78042ec07a4037113c21e9d41348ed114',
  },
  {
    id: 'vscode.typescript-language-features',
    version: '1.95.3',
    sha256: 'b1494642a46d1b139ab799e2ee0ae2453bdcef6ed1a718acca034445cfd9d87f',
  },
] as const

export const getOpenVsxUrl = ({ id, version }: { readonly id: string; readonly version: string }): string => {
  const [namespace, name] = id.split('.')
  return `https://open-vsx.org/api/${namespace}/${name}/${version}/file/${id}-${version}.vsix`
}

export const paths = {
  cache: `${root}/.tmp/cache`,
  vscodeExtensions: `${root}/.tmp/vscode-extensions`,
  extensionDist: `${root}/dist/extension`,
  app: `${root}/.tmp/app`,
}

// The id under which the bridge is installed as an Lvce Editor builtin extension.
export const bridgeExtensionId = 'builtin.vscode-extension-host'

// Lvce Editor's own language features, which tests disable to prove that
// results come from the VS Code extensions.
export const lvceLanguageFeatureExtensions = [
  'builtin.language-features-html',
  'builtin.language-features-css',
  'builtin.language-features-typescript',
]

// The patched app uses its own configuration and data directories.
export const applicationName = 'lvce-vscode-experiment'
