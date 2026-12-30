// Languages for which the bridge registers Lvce Editor providers. Lvce Editor needs
// them in the manifest, before any VS Code extension has started.
import * as Shim from '../../../src/bridge/Languages.ts'

export const contributedLanguages = [...Shim.contributedLanguages]

export const completionLanguages: readonly string[] = [...Shim.completionLanguages, 'javascriptreact', 'vue']
export const diagnosticLanguages: readonly string[] = [...Shim.diagnosticLanguages, 'javascriptreact', 'html', 'vue']
export const hoverLanguages: readonly string[] = [...Shim.hoverLanguages, 'javascriptreact', 'vue']
