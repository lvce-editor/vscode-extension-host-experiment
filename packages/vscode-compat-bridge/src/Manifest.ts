// The bridge's extension.json. It is generated, because Lvce Editor needs one entry
// per language and feature.
import type { Contributions } from './Config.ts'

export const providerPrefix = 'vscode-compat'

const createProviders = (method: string, languageIds: readonly string[]) => {
  return languageIds.map((languageId) => ({ id: `${providerPrefix}.${method}.${languageId}`, languageId }))
}

const navigationEvents = [
  'onDefinition',
  'onTypeDefinition',
  'onImplementation',
  'onReferences',
  'onRename',
  'onCodeAction',
  'onDocumentSymbol',
]

export interface Theme {
  readonly id: string
  readonly label: string
  readonly path: string
}

export interface Themes {
  readonly colorThemes: readonly Theme[]
  readonly iconThemes: readonly Theme[]
}

export const createManifest = (id: string, { config, languages }: Contributions, themes?: Themes) => ({
  activation: [
    ...config.completionLanguages.map((languageId) => `onCompletion:${languageId}`),
    ...config.diagnosticLanguages.map((languageId) => `onDiagnostic:${languageId}`),
    ...config.hoverLanguages.map((languageId) => `onHover:${languageId}`),
    ...config.completionLanguages.map((languageId) => `onFormatting:${languageId}`),
    ...config.completionLanguages.map((languageId) => `onLanguage:${languageId}`),
    ...config.navigationLanguages.flatMap((languageId) => navigationEvents.map((event) => `${event}:${languageId}`)),
    ...config.commands.map((command) => `onCommand:${command.id}`),
    ...(config.startup ? ['onStatusBarItem'] : []),
  ],
  browser: 'dist/bridgeMain.js',
  ...(themes && themes.colorThemes.length > 0 && { colorThemes: themes.colorThemes }),
  commands: config.commands,
  compatibility: { web: false },
  completionProviders: createProviders('provideCompletions', config.completionLanguages),
  contentSecurityPolicy: ["default-src 'none'", "script-src 'self'"],
  description: "Runs VS Code extensions in VS Code's own, unmodified extension host",
  diagnosticProviders: createProviders('provideDiagnostics', config.diagnosticLanguages),
  formattingProviders: createProviders('provideFormattingEdits', config.completionLanguages),
  hoverProviders: createProviders('provideHover', config.hoverLanguages),
  ...(themes && themes.iconThemes.length > 0 && { iconThemes: themes.iconThemes }),
  id,
  isolated: true,
  languages,
  name: 'VS Code Compatibility (experimental)',
  permissions: ['clipboard.write'],
  rpc: [
    {
      contentSecurityPolicy: ["default-src 'none'"],
      id: 'vscode-compat.worker',
      name: 'VS Code Compat Worker',
      type: 'web-worker-2',
      url: 'dist/compatWorkerMain.js',
    },
    {
      id: 'vscode-compat.host',
      name: 'VS Code Extension Host',
      type: 'node-process',
      url: 'node/launcherMain.js',
    },
    {
      id: 'vscode-compat.services',
      name: 'VS Code Compat Services',
      type: 'node-process',
      url: 'node/servicesMain.js',
    },
  ],
  signatureHelpProviders: createProviders('provideSignatureHelp', config.navigationLanguages),
  // The entries themselves are registered while VS Code extensions run.
  ...(config.startup && { statusBarItems: [{ id: `${providerPrefix}.statusBar` }] }),
})
