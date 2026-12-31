// Pinned inputs of the experiment. Downloads are verified against these hashes.
import { fileURLToPath } from 'node:url'

export const root = fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, '')

export const lvce = {
  version: 'v0.131.14',
  assetName: 'lvce-v0.131.14_amd64.deb',
  sha256: 'e8dc9db6bcb54c9e4948399b5e879b329a00188ce195b8cbacd8bc7189897f16',
}

export const getLvceDownloadUrl = (): string => {
  return `https://github.com/lvce-editor/lvce-editor/releases/download/${lvce.version}/${lvce.assetName}`
}

export { vscode } from '../packages/vscode-ext-host/scripts/vscodeVersion.ts'

// VS Code's built-in extensions, as published to Open VSX from the
// MIT-licensed Code - OSS sources, followed by third-party extensions.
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
  {
    id: 'vscode.json-language-features',
    version: '1.95.3',
    sha256: '8436d6ffe294bfb93d517ca37c4913a40bb0e035883c7b6aed9daaf1a32f6b80',
  },
  {
    id: 'vscode.php-language-features',
    version: '1.95.3',
    sha256: '290f1c3432b5e3dee7ab8b6b584e9f7031f334c3eb9637a90c73a40bde9c7c9e',
  },
  {
    id: 'vscode.emmet',
    version: '1.95.3',
    sha256: 'a79634af8ed656fc2436ecc33e30a569ebbe5b1d9258fb90e0a73a90e0a89c32',
  },
  // Popular third-party extensions from Open VSX.
  {
    id: 'redhat.vscode-yaml',
    version: '2.1.2026121008',
    sha256: '8a4ad4a78a51d51780a607542da801d3802c7a86147649fbb65610c38357802d',
  },
  {
    id: 'DavidAnson.vscode-markdownlint',
    version: '0.63.1',
    sha256: 'a3cfccc3714febf06b895eb70af301a8eb64ac5b14029e7527eb025558156967',
  },
  {
    id: 'ms-pyright.pyright',
    version: '1.1.402',
    sha256: '7ffa5a8649fa800b282c25ad70ce290367e036238d52727da7cdcac3d57439e9',
  },
  {
    id: 'tamasfe.even-better-toml',
    version: '0.21.2',
    sha256: 'f3dc44f1c551edef397a79f0f8c5db4066c6a547e210b5c3cec4400bf173b008',
  },
  {
    id: 'mads-hartmann.bash-ide-vscode',
    version: '1.43.2',
    sha256: '2eb16563ed946b801a45d3d298f0ca35a268d39656ea18f33062ff9d65fc04c2',
  },
  {
    id: 'EditorConfig.EditorConfig',
    version: '0.18.2',
    sha256: 'cbc0370ff204bc16d84a3ee6830536fc04355856fa0e895ab064e1a03cfcb84a',
  },
  {
    id: 'christian-kohler.path-intellisense',
    version: '2.8.0',
    sha256: 'a856e4436f4d9b4b03d581ec10f826fe79eeb6cb34f5eb9d5b013fd817aeb940',
  },
  {
    id: 'bierner.emojisense',
    version: '0.10.0',
    sha256: 'f698b36c9fb0e2c4ae9380f4016b007c6b1d4d61023db4451d70a3603a0c2377',
  },
  // AI coding agents with webview UIs. Their publishers release them on Open VSX
  // under their own (proprietary) licenses; they are downloaded at build time
  // and never committed. Both bundle a native CLI, so they are platform specific.
  {
    id: 'Anthropic.claude-code',
    version: '2.1.354',
    targetPlatform: 'linux-x64',
    sha256: 'ae8c9ce3e20c4c7876125aa8f3d750a5f4ccecaa541e220714c5522a3faa0d64',
  },
  {
    id: 'openai.chatgpt',
    version: '26.51215.61830',
    targetPlatform: 'linux-x64',
    sha256: '78068469ef6fb5b78a53064be3c2ee2165e6b6586be74db57bac145f98811a49',
  },
] as const

export interface PinnedExtension {
  readonly id: string
  readonly version: string
  readonly sha256: string
  readonly targetPlatform?: string
}

// Extensions of the app with VS Code's own extension host: the ones above without
// the coding agents, whose webviews it cannot show yet, and some that need more of
// the VS Code API than the shim has.
export const vscodeHostExtensions: readonly PinnedExtension[] = [
  ...vscodeExtensions.filter((extension) => !('targetPlatform' in extension)),
  {
    id: 'dbaeumer.vscode-eslint',
    version: '3.0.34',
    sha256: 'ca5334d46f6a39079e751ef4601bfc9f86bc3a46483e87291ec609239d161308',
  },
  {
    id: 'bradlc.vscode-tailwindcss',
    version: '0.16.0',
    sha256: '3fd7ceb8b20a88d1df01c3c95f240e7b3db14fd66b8f003c1d686790608d1942',
  },
  {
    id: 'esbenp.prettier-vscode',
    version: '12.4.0',
    sha256: 'fb730ea4306d09cdc0a3aaa9e9baae28058cc97a4fbfce8b056b377a0639a9fe',
  },
  {
    id: 'Vue.volar',
    version: '3.4.5',
    sha256: '0020f3c3ae6b81c1952ff8c442dae5a15b02729ceeb4a4a2ee8c5e1573a80dc0',
  },
]

export const getOpenVsxUrl = ({ id, version, targetPlatform }: Omit<PinnedExtension, 'sha256'>): string => {
  const [namespace, name] = id.split('.')
  if (targetPlatform) {
    return `https://open-vsx.org/api/${namespace}/${name}/${targetPlatform}/${version}/file/${id}-${version}@${targetPlatform}.vsix`
  }
  return `https://open-vsx.org/api/${namespace}/${name}/${version}/file/${id}-${version}.vsix`
}

export const getVsixFileName = ({ id, targetPlatform, version }: PinnedExtension): string => {
  return `${id}-${version}${targetPlatform ? `@${targetPlatform}` : ''}.vsix`
}

export const paths = {
  cache: `${root}/.tmp/cache`,
  vscodeExtensions: `${root}/.tmp/vscode-extensions`,
  extensionDist: `${root}/dist/extension`,
  app: `${root}/.tmp/app`,
  compatExtensionDist: `${root}/dist/compat-extension`,
  vscodeHostApp: `${root}/.tmp/app-vscode-host`,
  // The patched app without extensions, and its copies with one VS Code extension each.
  baseApp: `${root}/.tmp/app-base`,
  extensionApps: `${root}/.tmp/extension-apps`,
  suites: `${root}/e2e/extensions`,
  vscodeSource: `${root}/.tmp/vscode-source`,
  vscodeExtHost: `${root}/.tmp/vscode-ext-host`,
}

// The id under which the bridge is installed as an Lvce Editor builtin extension.
export const bridgeExtensionId = 'builtin.vscode-extension-host'

// The id of the bridge to VS Code's own extension host (packages/vscode-compat-bridge).
export const compatExtensionId = 'builtin.vscode-compat'

// Which extension host an app uses. Each app contains one of them:
//   shim    the hand-written `vscode` module in src/host
//   vscode  VS Code's unmodified extension host with vscode-compat-worker
export type HostKind = 'shim' | 'vscode'

export const parseHostKind = (args: readonly string[]): HostKind => {
  const prefix = '--host='
  const kind = args.find((arg) => arg.startsWith(prefix))?.slice(prefix.length) ?? 'shim'
  if (kind !== 'shim' && kind !== 'vscode') {
    throw new Error(`Unknown extension host "${kind}", expected "shim" or "vscode"`)
  }
  return kind
}

// Lvce Editor's own language features, which tests disable to prove that
// results come from the VS Code extensions.
export const lvceLanguageFeatureExtensions = [
  'builtin.language-features-html',
  'builtin.language-features-css',
  'builtin.language-features-typescript',
  'builtin.language-features-json',
]

// Lvce Editor's own ports of these tools, which would hide the VS Code extensions.
export const lvceToolExtensions = ['builtin.eslint', 'builtin.prettier']

// Everything of Lvce Editor that could answer instead of a VS Code extension.
export const lvceCompetingExtensions = [...lvceLanguageFeatureExtensions, ...lvceToolExtensions]

// The patched app uses its own configuration and data directories.
export const applicationName = 'lvce-vscode-experiment'
