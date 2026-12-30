// Reads the manifests of the installed VS Code extensions.
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { parseJsonWithComments } from './Json.ts'

export interface ContributedSnippet {
  readonly body: string
  readonly description: string
  readonly languageIds: readonly string[]
  readonly prefixes: readonly string[]
}

// What a language counts as a word, from its language configuration.
export interface WordDefinition {
  readonly languageId: string
  readonly regexFlags: string
  readonly regexSource: string
}

export interface InstalledExtension {
  readonly path: string
  readonly manifest: Record<string, any>
  readonly snippets?: readonly ContributedSnippet[]
  readonly wordDefinitions?: readonly WordDefinition[]
}

const nlsPattern = /^%([^%]+)%$/

const readJson = async (path: string): Promise<any> => {
  return parseJsonWithComments(await readFile(path, 'utf8'))
}

// package.json strings like "%html.format.enable.desc%" refer to package.nls.json.
export const localizeManifest = (value: any, messages: Record<string, any>): any => {
  if (typeof value === 'string') {
    const key = nlsPattern.exec(value)?.[1]
    const message = key === undefined ? undefined : messages[key]
    return (typeof message === 'object' ? message?.message : message) ?? value
  }
  if (Array.isArray(value)) {
    return value.map((item) => localizeManifest(item, messages))
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, localizeManifest(item, messages)]))
  }
  return value
}

const toLines = (value: unknown): string => [value ?? []].flat().join('\n')

// VS Code's workbench, not its extension host, reads the snippets of extensions.
const readSnippets = async (path: string, manifest: Record<string, any>): Promise<ContributedSnippet[]> => {
  const contributions: readonly any[] = manifest.contributes?.snippets ?? []
  // Several contributions often share one file, once per language.
  const languagesByFile = new Map<string, Set<string>>()
  for (const { language, path: file } of contributions) {
    const languageIds = languagesByFile.get(file) ?? new Set()
    for (const languageId of [language ?? []].flat()) {
      languageIds.add(languageId)
    }
    languagesByFile.set(file, languageIds)
  }
  const files = await Promise.all(
    [...languagesByFile].map(async ([file, languageIds]) => {
      try {
        return [await readJson(join(path, file)), [...languageIds]] as const
      } catch (error) {
        console.error(`[vscode-compat] failed to read snippets ${join(path, file)}: ${error}`)
        return [{}, []] as const
      }
    }),
  )
  return files.flatMap(([snippets, fileLanguageIds]) =>
    Object.entries(snippets as Record<string, any>).flatMap(([name, snippet]) => {
      const prefixes = [snippet?.prefix ?? []].flat().filter(Boolean)
      if (prefixes.length === 0) {
        return []
      }
      // A file without a language, or a snippet with a scope, names the languages itself.
      const scope = typeof snippet.scope === 'string' ? snippet.scope.split(',').map((id: string) => id.trim()) : []
      return [
        {
          body: toLines(snippet.body),
          description: toLines(snippet.description) || name,
          languageIds: scope.length > 0 ? scope : fileLanguageIds,
          prefixes,
        },
      ]
    }),
  )
}

// The workbench reads language configurations, too. The host only needs the word pattern.
const readWordDefinitions = async (path: string, manifest: Record<string, any>): Promise<WordDefinition[]> => {
  const languages: readonly any[] = manifest.contributes?.languages ?? []
  const definitions = await Promise.all(
    languages.map(async ({ configuration, id }) => {
      if (!id || !configuration) {
        return []
      }
      try {
        const { wordPattern } = await readJson(join(path, configuration))
        if (!wordPattern) {
          return []
        }
        const { flags = '', pattern } = typeof wordPattern === 'string' ? { pattern: wordPattern } : wordPattern
        const { source } = new RegExp(pattern, flags)
        return [{ languageId: id, regexFlags: flags, regexSource: source }]
      } catch (error) {
        console.error(`[vscode-compat] failed to read ${join(path, configuration)}: ${error}`)
        return []
      }
    }),
  )
  return definitions.flat()
}

export const readExtensions = async (extensionsPath: string): Promise<InstalledExtension[]> => {
  const entries = await readdir(extensionsPath, { withFileTypes: true })
  const directories = entries.filter((entry) => entry.isDirectory()).map((entry) => join(extensionsPath, entry.name))
  return Promise.all(
    directories.sort().map(async (path) => {
      const manifest = await readJson(join(path, 'package.json'))
      // Optional: extensions without translations have no package.nls.json.
      const messages = await readJson(join(path, 'package.nls.json')).catch(() => ({}))
      const [snippets, wordDefinitions] = await Promise.all([
        readSnippets(path, manifest),
        readWordDefinitions(path, manifest),
      ])
      return { manifest: localizeManifest(manifest, messages), path, snippets, wordDefinitions }
    }),
  )
}
