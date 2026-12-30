// The active editor of Lvce Editor: reading its text and selections, and applying
// the edits that extensions make.
import { URI, type UriComponents } from '../../vscode-ext-host/protocol/index.js'
import { snippetToText } from '../../../src/host/SnippetText.ts'
import type { Documents, HostSelection } from './Documents.ts'
import type { Invoke } from './Handlers.ts'
import { detectIndentation, indentSnippet } from './Indentation.ts'
import type { InstalledExtension } from './Manifests.ts'
import { createSnippetVariables } from './Snippets.ts'
import { createTextModel, offsetAt, positionAt, type Range, type TextModel } from './TextModel.ts'

export interface ActiveEditor {
  readonly uri: string
  readonly languageId: string
  readonly text: string
  // Groups of four: row and column of the start, row and column of the end; zero-based.
  readonly selections: readonly number[]
}

export interface EditOperation {
  readonly range: Range
  readonly text: string | null
}

export interface OffsetEdit {
  readonly startOffset: number
  readonly endOffset: number
  readonly inserted: string
}

export const toOffsetEdits = (edits: readonly EditOperation[], model: TextModel): readonly OffsetEdit[] => {
  return edits
    .map(({ range, text }) => ({
      endOffset: offsetAt(model, { column: range.endColumn, lineNumber: range.endLineNumber }),
      inserted: text ?? '',
      startOffset: offsetAt(model, { column: range.startColumn, lineNumber: range.startLineNumber }),
    }))
    .sort((a, b) => a.startOffset - b.startOffset || a.endOffset - b.endOffset)
}

export const applyOffsetEdits = (text: string, edits: readonly OffsetEdit[]): string => {
  let result = ''
  let offset = 0
  for (const edit of edits) {
    if (edit.startOffset < offset) {
      throw new Error('Overlapping ranges are not allowed!')
    }
    result += text.slice(offset, edit.startOffset) + edit.inserted
    offset = edit.endOffset
  }
  return result + text.slice(offset)
}

export const toHostSelections = (selections: readonly number[]): readonly HostSelection[] => {
  const result: HostSelection[] = []
  for (let i = 0; i + 3 < selections.length; i += 4) {
    result.push({
      positionColumn: selections[i + 3] + 1,
      positionLineNumber: selections[i + 2] + 1,
      selectionStartColumn: selections[i + 1] + 1,
      selectionStartLineNumber: selections[i] + 1,
    })
  }
  return result
}

export const fromHostSelections = (selections: readonly HostSelection[]): readonly number[] => {
  return selections.flatMap((selection) => {
    const start = [selection.selectionStartLineNumber - 1, selection.selectionStartColumn - 1]
    const end = [selection.positionLineNumber - 1, selection.positionColumn - 1]
    const isReversed = start[0] > end[0] || (start[0] === end[0] && start[1] > end[1])
    return isReversed ? [...end, ...start] : [...start, ...end]
  })
}

export interface EditorOptions {
  readonly documents: Documents
  // Calls a function of the bridge, which has access to Lvce Editor.
  readonly editor: Invoke
  readonly extensions: readonly InstalledExtension[]
  readonly getLanguageId: (path: string) => string
  readonly services: Invoke
  readonly toEditorUri: (uri: string) => string
  readonly workspaceFolder: string
}

export class Editor {
  readonly #options: EditorOptions

  constructor(options: EditorOptions) {
    this.#options = options
  }

  // Makes the host see the text and the selections of the active editor.
  async refresh(): Promise<string | undefined> {
    const active = (await this.#options.editor('getActiveEditor')) as ActiveEditor | undefined
    if (!active) {
      return undefined
    }
    return this.accept(active)
  }

  accept({ languageId, selections, text, uri }: ActiveEditor): string {
    const { documents } = this.#options
    const normalized = (uri.startsWith('/') ? URI.file(uri) : URI.parse(uri)).toString()
    const known = documents.get(normalized)?.languageId
    documents.sync({ languageId: languageId || known || this.#options.getLanguageId(uri), text, uri: normalized })
    documents.setActive(normalized)
    documents.setSelections(normalized, toHostSelections(selections))
    return normalized
  }

  // TextEditor.edit and workspace.applyEdit. When this resolves, the host has the new text.
  async applyEdits(uri: string, edits: readonly EditOperation[]): Promise<boolean> {
    const { documents, editor, services } = this.#options
    const document = documents.get(uri)
    if (!document?.hasEditor) {
      return this.#editFile(uri, edits, services)
    }
    const offsetEdits = toOffsetEdits(edits, document.model)
    const text = applyOffsetEdits(document.model.text, offsetEdits)
    if (text === document.model.text) {
      return true
    }
    // Lvce Editor refuses if its text is not the one that the edits were made for.
    const applied = await editor('applyEdits', this.#options.toEditorUri(uri), document.model.text, offsetEdits)
    if (applied) {
      await this.refresh()
    }
    return Boolean(applied)
  }

  async #editFile(uri: string, edits: readonly EditOperation[], services: Invoke): Promise<boolean> {
    const path = URI.parse(uri).fsPath
    const { documents } = this.#options
    const { error, value } = await services('Services.readFile', path)
    if (error) {
      throw new Error(`cannot edit ${uri}: ${error.message}`)
    }
    const model = createTextModel(new TextDecoder().decode(value))
    const text = applyOffsetEdits(model.text, toOffsetEdits(edits, model))
    const { error: writeError } = await services('Services.writeFile', path, new TextEncoder().encode(text))
    if (writeError) {
      throw new Error(`cannot edit ${uri}: ${writeError.message}`)
    }
    const document = documents.get(uri)
    if (document) {
      documents.updateInBackground(uri, text)
    }
    return true
  }

  async insertSnippet(uri: string, template: string, ranges: readonly Range[]): Promise<boolean> {
    const document = this.#options.documents.get(uri)
    if (!document) {
      return false
    }
    const { model } = document
    const indentation = detectIndentation(model.lines)
    const edits = ranges.map((range) => {
      const start = { column: range.startColumn, lineNumber: range.startLineNumber }
      const end = { column: range.endColumn, lineNumber: range.endLineNumber }
      const variables = {
        ...createSnippetVariables(document, start, this.#options.workspaceFolder),
        TM_SELECTED_TEXT: model.text.slice(offsetAt(model, start), offsetAt(model, end)),
      }
      const lineBefore = model.lines[start.lineNumber - 1].slice(0, start.column - 1)
      return { range, text: indentSnippet(snippetToText(template, variables), lineBefore, indentation) }
    })
    return this.applyEdits(uri, edits)
  }

  async setSelections(uri: string, selections: readonly HostSelection[]): Promise<void> {
    await this.#options.editor('setSelections', this.#options.toEditorUri(uri), fromHostSelections(selections))
    this.#options.documents.setSelections(uri, selections)
  }

  // window.showTextDocument. Lvce Editor opens the file, then the host gets its text.
  async show(components: UriComponents, selection: Range | undefined): Promise<string | undefined> {
    const uri = URI.revive(components).toString()
    await this.#options.editor('openUri', this.#options.toEditorUri(uri))
    const active = await this.refresh()
    if (active === uri && selection) {
      const { endColumn, endLineNumber, startColumn, startLineNumber } = selection
      await this.setSelections(uri, [
        {
          positionColumn: endColumn,
          positionLineNumber: endLineNumber,
          selectionStartColumn: startColumn,
          selectionStartLineNumber: startLineNumber,
        },
      ])
    }
    return active === uri ? uri : undefined
  }
}

// A place in a file, in the form that Lvce Editor's definition and reference features use.
export const toEditorLocation = (uri: string, range: Range, model: TextModel) => {
  const start = { column: range.startColumn, lineNumber: range.startLineNumber }
  const end = { column: range.endColumn, lineNumber: range.endLineNumber }
  return {
    endColumnIndex: range.endColumn - 1,
    endOffset: offsetAt(model, end),
    endRowIndex: range.endLineNumber - 1,
    startColumnIndex: range.startColumn - 1,
    startOffset: offsetAt(model, start),
    startRowIndex: range.startLineNumber - 1,
    uri,
  }
}

// Lvce Editor selects a definition and puts the cursor at its end, VS Code puts it at the start,
// which matters for whole blocks. The range of a name stays: Lvce Editor compares it with those
// of the references, so that the definition is not listed twice.
export const collapseBlock = (location: ReturnType<typeof toEditorLocation>) => {
  if (location.startRowIndex === location.endRowIndex) {
    return location
  }
  return {
    ...location,
    endColumnIndex: location.startColumnIndex,
    endOffset: location.startOffset,
    endRowIndex: location.startRowIndex,
  }
}

export const toSelection = (model: TextModel, offset: number): HostSelection => {
  const { column, lineNumber } = positionAt(model, offset)
  return {
    positionColumn: column,
    positionLineNumber: lineNumber,
    selectionStartColumn: column,
    selectionStartLineNumber: lineNumber,
  }
}
