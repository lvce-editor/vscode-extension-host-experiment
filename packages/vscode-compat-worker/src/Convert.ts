// Converts results of the host's providers to Lvce Editor's language feature protocol.
import { snippetToText } from '../../../src/host/SnippetText.ts'
import type { Marker } from './Markers.ts'
import { offsetAt, type Range, type TextModel } from './TextModel.ts'

// Lvce Editor's completion item kinds (completion-worker EditorCompletionType).
const LvceKind = { Field: 8, File: 7, Folder: 6, Function: 3, Keyword: 5, Property: 1, Value: 2, Variable: 4 }

// Index: VS Code's internal CompletionItemKind (editor/common/languages.ts), which
// differs from the numbers of the public API.
const kinds = [
  LvceKind.Function, // Method
  LvceKind.Function, // Function
  LvceKind.Function, // Constructor
  LvceKind.Field, // Field
  LvceKind.Variable, // Variable
  LvceKind.Property, // Class
  LvceKind.Property, // Struct
  LvceKind.Property, // Interface
  LvceKind.Property, // Module
  LvceKind.Property, // Property
  LvceKind.Property, // Event
  LvceKind.Keyword, // Operator
  LvceKind.Value, // Unit
  LvceKind.Value, // Value
  LvceKind.Variable, // Constant
  LvceKind.Property, // Enum
  LvceKind.Value, // EnumMember
  LvceKind.Keyword, // Keyword
  LvceKind.Value, // Text
  LvceKind.Value, // Color
  LvceKind.File, // File
  LvceKind.Value, // Reference
  LvceKind.Value, // Customcolor
  LvceKind.Folder, // Folder
]

type CompletionRange = Range | { readonly insert: Range; readonly replace: Range }

// ISuggestDataDto and ISuggestResultDto, whose field names are single letters.
export interface SuggestItem {
  readonly a: string | { readonly label: string }
  readonly b?: number
  readonly c?: string
  readonly e?: string
  readonly h?: string
  readonly i?: number
  readonly j?: CompletionRange
}

export interface SuggestResult {
  readonly a: { readonly insert: Range; readonly replace: Range }
  readonly b: readonly SuggestItem[]
  readonly x?: number
}

// CompletionItemInsertTextRule.InsertAsSnippet
const insertAsSnippet = 4

export const getLabel = (item: SuggestItem): string => (typeof item.a === 'string' ? item.a : item.a.label)

export const compareItems = (a: SuggestItem, b: SuggestItem): number => {
  const left = (a.e ?? getLabel(a)).toLowerCase()
  const right = (b.e ?? getLabel(b)).toLowerCase()
  if (left === right) {
    return 0
  }
  return left < right ? -1 : 1
}

export const toLvceCompletionItem = (item: SuggestItem, defaultRange: CompletionRange, model: TextModel) => {
  const label = getLabel(item)
  const insertText = item.h ?? label
  const range = item.j ?? defaultRange
  const replace = 'replace' in range ? range.replace : range
  return {
    flags: 0,
    kind: kinds[item.b ?? -1] ?? LvceKind.Value,
    label,
    replacementRange: {
      endOffset: offsetAt(model, { column: replace.endColumn, lineNumber: replace.endLineNumber }),
      startOffset: offsetAt(model, { column: replace.startColumn, lineNumber: replace.startLineNumber }),
    },
    snippet: item.i !== undefined && item.i & insertAsSnippet ? snippetToText(insertText) : insertText,
    ...(item.c && { detail: item.c }),
  }
}

// VS Code's MarkerSeverity.
const markerTypes: Record<number, 'error' | 'warning' | 'info' | 'hint'> = {
  1: 'hint',
  2: 'info',
  4: 'warning',
  8: 'error',
}

export const toLvceDiagnostic = (marker: Marker) => {
  const code = typeof marker.code === 'object' ? marker.code.value : marker.code
  return {
    columnIndex: marker.startColumn - 1,
    endColumnIndex: marker.endColumn - 1,
    endRowIndex: marker.endLineNumber - 1,
    message: marker.message,
    rowIndex: marker.startLineNumber - 1,
    type: markerTypes[marker.severity] ?? 'error',
    ...(marker.source && { source: marker.source }),
    ...(code !== undefined && { code }),
  }
}

export interface HostTextEdit {
  readonly range: Range
  readonly text: string
}

export const toLvceEdits = (edits: readonly HostTextEdit[], model: TextModel) => {
  return edits.map(({ range, text }) => ({
    endOffset: offsetAt(model, { column: range.endColumn, lineNumber: range.endLineNumber }),
    inserted: text,
    startOffset: offsetAt(model, { column: range.startColumn, lineNumber: range.startLineNumber }),
  }))
}
