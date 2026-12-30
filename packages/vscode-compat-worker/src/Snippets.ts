// Completions for the snippets that extensions contribute in their package.json.
import { type SnippetVariables, snippetToText } from '../../../src/host/SnippetText.ts'
import type { OpenDocument } from './Documents.ts'
import { detectIndentation, indentSnippet } from './Indentation.ts'
import type { ContributedSnippet, InstalledExtension } from './Manifests.ts'
import { getFilter } from './Convert.ts'
import { offsetAt, type Position } from './TextModel.ts'

const snippetKind = 3

const pad = (value: number): string => String(value).padStart(2, '0')

export const createSnippetVariables = (
  document: Pick<OpenDocument, 'components' | 'model'>,
  position: Position,
  workspaceFolder: string,
  now = new Date(),
): SnippetVariables => {
  const path = document.components.path ?? ''
  const slash = path.lastIndexOf('/')
  const fileName = path.slice(slash + 1)
  const directory = path.slice(0, Math.max(0, slash))
  const line = document.model.lines[position.lineNumber - 1] ?? ''
  return {
    CURRENT_DATE: pad(now.getDate()),
    CURRENT_HOUR: pad(now.getHours()),
    CURRENT_MINUTE: pad(now.getMinutes()),
    CURRENT_MONTH: pad(now.getMonth() + 1),
    CURRENT_SECOND: pad(now.getSeconds()),
    CURRENT_YEAR: String(now.getFullYear()),
    CURRENT_YEAR_SHORT: String(now.getFullYear()).slice(-2),
    RELATIVE_FILEPATH:
      workspaceFolder && path.startsWith(`${workspaceFolder}/`) ? path.slice(workspaceFolder.length + 1) : path,
    TM_CURRENT_LINE: line,
    TM_DIRECTORY: directory,
    TM_FILENAME: fileName,
    TM_FILENAME_BASE: fileName.replace(/(.)\.[^.]*$/, '$1'),
    TM_FILEPATH: path,
    TM_LINE_INDEX: String(position.lineNumber - 1),
    TM_LINE_NUMBER: String(position.lineNumber),
    WORKSPACE_FOLDER: workspaceFolder,
    WORKSPACE_NAME: workspaceFolder.slice(workspaceFolder.lastIndexOf('/') + 1),
  }
}

// The length of the longest start of the prefix that ends at the cursor. VS Code
// replaces it, also if it contains characters that are not part of a word ("!").
export const getTypedLength = (lineBefore: string, prefix: string): number => {
  const before = lineBefore.toLowerCase()
  const lowerPrefix = prefix.toLowerCase()
  for (let length = Math.min(before.length, prefix.length); length > 0; length--) {
    if (!before.endsWith(lowerPrefix.slice(0, length))) {
      continue
    }
    const previous = before[before.length - length - 1]
    const continuesWord = previous !== undefined && /\w/.test(previous) && /\w/.test(lowerPrefix[0])
    if (!continuesWord) {
      return length
    }
  }
  return 0
}

export const getSnippets = (
  extensions: readonly InstalledExtension[],
  languageId: string,
): readonly ContributedSnippet[] => {
  return extensions.flatMap(({ snippets = [] }) =>
    snippets.filter(({ languageIds }) => languageIds.length === 0 || languageIds.includes(languageId)),
  )
}

export const getSnippetCompletions = (
  snippets: readonly ContributedSnippet[],
  document: Pick<OpenDocument, 'components' | 'languageId' | 'model'>,
  position: Position,
  workspaceFolder: string,
) => {
  const line = document.model.lines[position.lineNumber - 1] ?? ''
  const lineBefore = line.slice(0, position.column - 1)
  const isAfterWord = /\w$/.test(lineBefore)
  const variables = createSnippetVariables(document, position, workspaceFolder)
  const endOffset = offsetAt(document.model, position)
  const indentation = detectIndentation(document.model.lines)
  return (
    snippets
      .flatMap((snippet) =>
        snippet.prefixes.map((prefix) => ({ prefix, snippet, typed: getTypedLength(lineBefore, prefix) })),
      )
      .filter(({ typed }) => typed > 0 || !isAfterWord)
      // After "random-f", "random-float" is a better match than "for".
      .sort((a, b) => b.typed - a.typed)
      .map(({ prefix, snippet, typed }) => ({
        detail: snippet.description,
        flags: 0,
        kind: snippetKind,
        label: prefix,
        replacementRange: { endOffset, startOffset: endOffset - typed },
        snippet: indentSnippet(snippetToText(snippet.body, variables), lineBefore, indentation),
        ...getFilter(lineBefore, typed, document.languageId),
      }))
  )
}
