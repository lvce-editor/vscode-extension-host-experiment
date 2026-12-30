// The bridge's extension.json. It is generated, because Lvce Editor needs one entry
// per language and feature.
import { completionLanguages, contributedLanguages, diagnosticLanguages, hoverLanguages } from './Languages.ts'

export const providerPrefix = 'vscode-compat'

const createProviders = (method: string, languageIds: readonly string[]) => {
  return languageIds.map((languageId) => ({ id: `${providerPrefix}.${method}.${languageId}`, languageId }))
}

export const createManifest = (id: string) => ({
  activation: [
    ...completionLanguages.map((languageId) => `onCompletion:${languageId}`),
    ...diagnosticLanguages.map((languageId) => `onDiagnostic:${languageId}`),
    ...hoverLanguages.map((languageId) => `onHover:${languageId}`),
    ...completionLanguages.map((languageId) => `onFormatting:${languageId}`),
    ...completionLanguages.map((languageId) => `onLanguage:${languageId}`),
  ],
  browser: 'dist/bridgeMain.js',
  compatibility: { web: false },
  completionProviders: createProviders('provideCompletions', completionLanguages),
  contentSecurityPolicy: ["default-src 'none'", "script-src 'self'"],
  description: "Runs VS Code extensions in VS Code's own, unmodified extension host",
  diagnosticProviders: createProviders('provideDiagnostics', diagnosticLanguages),
  formattingProviders: createProviders('provideFormattingEdits', completionLanguages),
  hoverProviders: createProviders('provideHover', hoverLanguages),
  id,
  isolated: true,
  languages: contributedLanguages,
  name: 'VS Code Compatibility (experimental)',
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
})
