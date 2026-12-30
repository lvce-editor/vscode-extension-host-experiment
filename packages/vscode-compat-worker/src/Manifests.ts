// Turns the manifests of installed extensions into what the host needs at startup.
import type { UriComponents } from '../../vscode-ext-host/protocol/index.js'
import type { InstalledExtension } from '../../vscode-ext-host/src/Extensions.ts'

export type { ContributedSnippet, InstalledExtension } from '../../vscode-ext-host/src/Extensions.ts'

export const getExtensionId = (manifest: Record<string, any>): string => `${manifest.publisher}.${manifest.name}`

const toArray = (value: any): readonly any[] => [value ?? []].flat()

// Contributions that imply an activation event, as in VS Code.
export const getActivationEvents = ({ activationEvents = [], browser, contributes = {}, main }: any): string[] => {
  if (main === undefined && browser === undefined) {
    return []
  }
  const events = new Set<string>(activationEvents)
  for (const language of toArray(contributes.languages)) {
    // VS Code derives the event only from languages with a language configuration.
    if (language.id && language.configuration) {
      events.add(`onLanguage:${language.id}`)
    }
  }
  for (const command of toArray(contributes.commands)) {
    events.add(`onCommand:${command.command}`)
  }
  for (const view of Object.values(contributes.views ?? {}).flat() as any[]) {
    events.add(`onView:${view.id}`)
  }
  for (const editor of toArray(contributes.customEditors)) {
    events.add(`onCustomEditor:${editor.viewType}`)
  }
  for (const task of toArray(contributes.taskDefinitions)) {
    events.add(`onTaskType:${task.type}`)
  }
  return [...events]
}

export const createExtensionSnapshot = (
  extensions: readonly InstalledExtension[],
  toFileUri: (path: string) => UriComponents,
) => {
  const allExtensions = extensions.map(({ manifest, path }) => {
    const id = getExtensionId(manifest)
    return {
      ...manifest,
      enabledApiProposals: manifest.enabledApiProposals ?? [],
      extensionLocation: toFileUri(path),
      id,
      identifier: { _lower: id.toLowerCase(), value: id },
      isBuiltin: manifest.publisher === 'vscode',
      isUnderDevelopment: false,
      isUserBuiltin: false,
      preRelease: false,
      publisherDisplayName: manifest.publisher,
      targetPlatform: 'undefined',
    }
  })
  return {
    activationEvents: Object.fromEntries(
      extensions.map(({ manifest }) => [getExtensionId(manifest).toLowerCase(), getActivationEvents(manifest)]),
    ),
    allExtensions,
    myExtensions: allExtensions.map((extension) => extension.identifier),
    versionId: 0,
  }
}

export const getLanguageIds = (extensions: readonly InstalledExtension[]): string[] => {
  return [
    ...new Set(
      extensions.flatMap(({ manifest }) =>
        toArray(manifest.contributes?.languages).map((language): string => language.id),
      ),
    ),
  ].filter(Boolean)
}

// Only for documents that extensions open themselves. Lvce Editor decides the
// language of files that are open in the editor.
export const getLanguageId = (extensions: readonly InstalledExtension[], path: string): string => {
  const fileName = path.slice(path.lastIndexOf('/') + 1)
  const languages = extensions.flatMap(({ manifest }) => toArray(manifest.contributes?.languages))
  const language =
    languages.find(({ filenames = [] }) => filenames.includes(fileName)) ??
    languages.find(({ extensions: suffixes = [] }) => suffixes.some((suffix: string) => fileName.endsWith(suffix)))
  return language?.id ?? 'plaintext'
}
