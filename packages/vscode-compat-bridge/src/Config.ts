// What the bridge registers. It depends on the installed VS Code extensions, so the build
// writes it to dist/bridgeConfig.js, next to the bridge.
import {
  type Command,
  coreLanguageIds,
  getCommands,
  getLanguages,
  type Manifest,
  needsStartup,
} from './Contributions.ts'
import { completionLanguages, contributedLanguages, diagnosticLanguages, hoverLanguages } from './Languages.ts'

export interface BridgeConfig {
  readonly commands: readonly Command[]
  readonly completionLanguages: readonly string[]
  readonly diagnosticLanguages: readonly string[]
  readonly hoverLanguages: readonly string[]
  // Definitions, references, renaming, code actions, signature help and symbols.
  readonly navigationLanguages: readonly string[]
  // Whether the extension host starts together with Lvce Editor, or with the first request.
  readonly startup: boolean
}

export interface Contributions {
  readonly config: BridgeConfig
  readonly languages: readonly object[]
}

// The app with the base extensions: a fixed set of languages, the host starts when it is needed.
export const createBaseContributions = (manifests: readonly Manifest[]): Contributions => ({
  config: {
    commands: getCommands(manifests),
    completionLanguages,
    diagnosticLanguages,
    hoverLanguages,
    navigationLanguages: hoverLanguages,
    startup: false,
  },
  languages: contributedLanguages,
})

// The app of one extension: whatever the extension could support.
export const createExtensionContributions = (manifests: readonly Manifest[]): Contributions => {
  const languages = getLanguages(manifests)
  const languageIds = [...new Set([...coreLanguageIds, ...languages.map(({ id }) => id)])]
  return {
    config: {
      commands: getCommands(manifests),
      completionLanguages: languageIds,
      diagnosticLanguages: languageIds,
      hoverLanguages: languageIds,
      navigationLanguages: languageIds,
      startup: needsStartup(manifests),
    },
    languages,
  }
}

export const renderConfig = (config: BridgeConfig): string =>
  `export const config = ${JSON.stringify(config, null, 2)}\n`
