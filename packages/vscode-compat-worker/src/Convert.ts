// Converts results of the host's providers to Lvce Editor's language feature protocol.
import { snippetToText } from '../../../src/host/SnippetText.ts'
import type { Marker } from './Markers.ts'
import { offsetAt, type Position, type Range, type TextModel } from './TextModel.ts'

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
  readonly f?: string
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

const wordPattern = /[\w-]+$/
const jsonWordPattern = /[\w.-]+$/

// VS Code compares items with the text that they replace, Lvce Editor with the word before
// the cursor. With these fields (scripts/Patches.ts), Lvce Editor finds "Auth::check" for
// "Auth::ch": it compares items with `filterPrefix` and the word without its first
// `filterSkip` characters. As in VS Code, spaces at the start are ignored.
export const getFilter = (lineBefore: string, typed: number, languageId: string) => {
  const replaced = lineBefore.slice(lineBefore.length - typed)
  const pattern = languageId === 'json' || languageId === 'jsonc' ? jsonWordPattern : wordPattern
  const word = pattern.exec(lineBefore)?.[0] ?? ''
  return typed > word.length
    ? { filterPrefix: replaced.slice(0, typed - word.length).trimStart() }
    : { filterSkip: word.length - typed }
}

export const toLvceCompletionItem = (
  item: SuggestItem,
  defaultRange: CompletionRange,
  { languageId, model }: { readonly languageId: string; readonly model: TextModel },
  position: Position,
) => {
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
    ...(item.f && item.f !== label && { filterText: item.f }),
    ...(replace.startLineNumber === position.lineNumber &&
      replace.startColumn <= position.column &&
      getFilter(
        model.lines[position.lineNumber - 1].slice(0, position.column - 1),
        position.column - replace.startColumn,
        languageId,
      )),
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

const entities: Readonly<Record<string, string>> = { amp: '&', gt: '>', lt: '<', nbsp: ' ', quot: '"' }

// VS Code escapes text with HTML entities (MarkdownString.appendText). Lvce Editor's hover
// shows them as they are. In code, they are not entities.
export const decodeEntities = (markdown: string): string => {
  const parts = markdown.split(/(```[\s\S]*?```|`[^`\n]*`)/)
  return parts
    .map((part, index) => {
      const isCode = index % 2 === 1
      return isCode
        ? part
        : part.replaceAll(/&(?:#(\d{1,6})|(\w+));/g, (match, code, name) =>
            code ? String.fromCodePoint(Number(code)) : (entities[name] ?? match),
          )
    })
    .join('')
}

const toText = (documentation: { readonly value: string } | string | undefined): string => {
  return (typeof documentation === 'string' ? documentation : documentation?.value) ?? ''
}

export const toLvceSignatureHelp = ({ activeParameter, activeSignature, signatures }: any) => ({
  activeParameter: signatures[activeSignature]?.activeParameter ?? activeParameter ?? 0,
  activeSignature: activeSignature ?? 0,
  signatures: signatures.map(({ documentation, label, parameters }: any) => ({
    documentation: toText(documentation),
    label,
    parameters: (parameters ?? []).map((parameter: any) => ({
      documentation: toText(parameter.documentation),
      // Either the text itself or its place in the label of the signature.
      label: Array.isArray(parameter.label) ? label.slice(...parameter.label) : parameter.label,
    })),
  })),
})

export const toLvceSymbol = (symbol: any, model: TextModel): object => {
  const getOffsets = (range: Range): readonly [number, number] => [
    offsetAt(model, { column: range.startColumn, lineNumber: range.startLineNumber }),
    offsetAt(model, { column: range.endColumn, lineNumber: range.endLineNumber }),
  ]
  const [startOffset, endOffset] = getOffsets(symbol.range)
  const [selectionStartOffset, selectionEndOffset] = getOffsets(symbol.selectionRange)
  return {
    children: (symbol.children ?? []).map((child: any) => toLvceSymbol(child, model)),
    detail: symbol.detail ?? '',
    endOffset,
    // The protocol counts from zero, the kinds of Lvce Editor and the public API from one.
    kind: symbol.kind + 1,
    name: symbol.name,
    selectionEndOffset,
    selectionStartOffset,
    startOffset,
  }
}
