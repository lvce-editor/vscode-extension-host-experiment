// Value types of the `vscode` API that VS Code extensions construct, extend or
// compare with `instanceof`. The language client bundles subclass several of
// these at module load time, so they must be real classes.
import { URI, Utils } from 'vscode-uri'

export class Uri extends URI {
  static override parse(value: string, strict?: boolean): Uri {
    return Uri.fromUri(URI.parse(value, strict))
  }

  static override file(path: string): Uri {
    return Uri.fromUri(URI.file(path))
  }

  static override from(components: {
    scheme: string
    authority?: string
    path?: string
    query?: string
    fragment?: string
  }): Uri {
    return Uri.fromUri(URI.from(components))
  }

  static joinPath(base: URI, ...pathSegments: string[]): Uri {
    return Uri.fromUri(Utils.joinPath(base, ...pathSegments))
  }

  static override revive(data: any): any {
    if (!data) {
      return data
    }
    return Uri.fromUri(URI.revive(data))
  }

  static fromUri(uri: URI): Uri {
    if (uri instanceof Uri) {
      return uri
    }
    return new Uri(uri.scheme, uri.authority, uri.path, uri.query, uri.fragment)
  }

  // VS Code's Uri.with keeps the subclass.
  override with(change: {
    scheme?: string
    authority?: string | null
    path?: string | null
    query?: string | null
    fragment?: string | null
  }): Uri {
    return Uri.fromUri(super.with(change))
  }

  constructor(scheme: string, authority: string, path: string, query: string, fragment: string) {
    // URI's protected constructor accepts these positional components.
    // @ts-ignore
    super(scheme, authority, path, query, fragment)
  }
}

export class Disposable {
  static from(...disposables: { dispose(): any }[]): Disposable {
    return new Disposable(() => {
      for (const disposable of disposables) {
        disposable?.dispose()
      }
    })
  }

  #callOnDispose: (() => any) | undefined

  constructor(callOnDispose: () => any) {
    this.#callOnDispose = callOnDispose
  }

  dispose(): any {
    const callback = this.#callOnDispose
    this.#callOnDispose = undefined
    return callback?.()
  }
}

export type Event<T> = (listener: (e: T) => any, thisArgs?: any, disposables?: Disposable[]) => Disposable

export class EventEmitter<T> {
  #listeners = new Set<(e: T) => any>()
  #event: Event<T> | undefined

  get event(): Event<T> {
    if (!this.#event) {
      this.#event = (listener, thisArgs, disposables) => {
        const bound = thisArgs ? listener.bind(thisArgs) : listener
        this.#listeners.add(bound)
        const disposable = new Disposable(() => {
          this.#listeners.delete(bound)
        })
        if (Array.isArray(disposables)) {
          disposables.push(disposable)
        }
        return disposable
      }
    }
    return this.#event
  }

  fire(data: T): void {
    for (const listener of [...this.#listeners]) {
      try {
        listener(data)
      } catch (error) {
        console.error('[vscode-extension-host] event listener failed', error)
      }
    }
  }

  dispose(): void {
    this.#listeners.clear()
  }
}

export const noneEvent: Event<any> = () => new Disposable(() => {})

export class CancellationError extends Error {
  constructor() {
    super('Canceled')
    this.name = 'Canceled'
  }
}

export interface CancellationToken {
  readonly isCancellationRequested: boolean
  readonly onCancellationRequested: Event<any>
}

export class CancellationTokenSource {
  #emitter = new EventEmitter<void>()
  #cancelled = false
  readonly token: CancellationToken

  constructor() {
    const self = this
    this.token = {
      get isCancellationRequested() {
        return self.#cancelled
      },
      onCancellationRequested: this.#emitter.event,
    }
  }

  cancel(): void {
    if (!this.#cancelled) {
      this.#cancelled = true
      this.#emitter.fire()
    }
  }

  dispose(): void {
    this.#emitter.dispose()
  }
}

export class Position {
  readonly line: number
  readonly character: number

  constructor(line: number, character: number) {
    if (line < 0 || character < 0) {
      throw new Error('Illegal argument: line and character must be non-negative')
    }
    this.line = line
    this.character = character
  }

  isBefore(other: Position): boolean {
    return this.line < other.line || (this.line === other.line && this.character < other.character)
  }

  isBeforeOrEqual(other: Position): boolean {
    return this.isBefore(other) || this.isEqual(other)
  }

  isAfter(other: Position): boolean {
    return !this.isBeforeOrEqual(other)
  }

  isAfterOrEqual(other: Position): boolean {
    return !this.isBefore(other)
  }

  isEqual(other: Position): boolean {
    return this.line === other.line && this.character === other.character
  }

  compareTo(other: Position): number {
    if (this.isBefore(other)) {
      return -1
    }
    if (this.isEqual(other)) {
      return 0
    }
    return 1
  }

  translate(
    lineDeltaOrChange?: number | { lineDelta?: number; characterDelta?: number },
    characterDelta = 0,
  ): Position {
    if (typeof lineDeltaOrChange === 'object' && lineDeltaOrChange) {
      return this.translate(lineDeltaOrChange.lineDelta ?? 0, lineDeltaOrChange.characterDelta ?? 0)
    }
    return new Position(this.line + (lineDeltaOrChange ?? 0), this.character + characterDelta)
  }

  with(lineOrChange?: number | { line?: number; character?: number }, character?: number): Position {
    if (typeof lineOrChange === 'object' && lineOrChange) {
      return new Position(lineOrChange.line ?? this.line, lineOrChange.character ?? this.character)
    }
    return new Position(lineOrChange ?? this.line, character ?? this.character)
  }

  toJSON(): { line: number; character: number } {
    return { line: this.line, character: this.character }
  }
}

export class Range {
  readonly start: Position
  readonly end: Position

  constructor(
    startOrLine: Position | number,
    endOrCharacter: Position | number,
    endLine?: number,
    endCharacter?: number,
  ) {
    let start: Position
    let end: Position
    if (typeof startOrLine === 'number') {
      start = new Position(startOrLine, endOrCharacter as number)
      end = new Position(endLine as number, endCharacter as number)
    } else {
      start = startOrLine
      end = endOrCharacter as Position
    }
    if (end.isBefore(start)) {
      ;[start, end] = [end, start]
    }
    this.start = start
    this.end = end
  }

  get isEmpty(): boolean {
    return this.start.isEqual(this.end)
  }

  get isSingleLine(): boolean {
    return this.start.line === this.end.line
  }

  contains(positionOrRange: Position | Range): boolean {
    if (positionOrRange instanceof Range) {
      return this.contains(positionOrRange.start) && this.contains(positionOrRange.end)
    }
    return positionOrRange.isAfterOrEqual(this.start) && positionOrRange.isBeforeOrEqual(this.end)
  }

  isEqual(other: Range): boolean {
    return this.start.isEqual(other.start) && this.end.isEqual(other.end)
  }

  intersection(other: Range): Range | undefined {
    const start = this.start.isAfter(other.start) ? this.start : other.start
    const end = this.end.isBefore(other.end) ? this.end : other.end
    if (start.isAfter(end)) {
      return undefined
    }
    return new Range(start, end)
  }

  union(other: Range): Range {
    const start = this.start.isBefore(other.start) ? this.start : other.start
    const end = this.end.isAfter(other.end) ? this.end : other.end
    return new Range(start, end)
  }

  with(startOrChange?: Position | { start?: Position; end?: Position }, end?: Position): Range {
    if (startOrChange && !(startOrChange instanceof Position)) {
      return new Range(startOrChange.start ?? this.start, startOrChange.end ?? this.end)
    }
    return new Range(startOrChange ?? this.start, end ?? this.end)
  }

  toJSON(): unknown {
    return [this.start.toJSON(), this.end.toJSON()]
  }
}

export class Selection extends Range {
  readonly anchor: Position
  readonly active: Position

  constructor(
    anchorOrLine: Position | number,
    activeOrCharacter: Position | number,
    activeLine?: number,
    activeCharacter?: number,
  ) {
    let anchor: Position
    let active: Position
    if (typeof anchorOrLine === 'number') {
      anchor = new Position(anchorOrLine, activeOrCharacter as number)
      active = new Position(activeLine as number, activeCharacter as number)
    } else {
      anchor = anchorOrLine
      active = activeOrCharacter as Position
    }
    super(anchor, active)
    this.anchor = anchor
    this.active = active
  }

  get isReversed(): boolean {
    return this.anchor.isAfter(this.active)
  }
}

export const EndOfLine = {
  LF: 1,
  CRLF: 2,
} as const
export type EndOfLine = (typeof EndOfLine)[keyof typeof EndOfLine]

export class TextEdit {
  static replace(range: Range, newText: string): TextEdit {
    return new TextEdit(range, newText)
  }

  static insert(position: Position, newText: string): TextEdit {
    return new TextEdit(new Range(position, position), newText)
  }

  static delete(range: Range): TextEdit {
    return new TextEdit(range, '')
  }

  static setEndOfLine(eol: EndOfLine): TextEdit {
    const edit = new TextEdit(new Range(0, 0, 0, 0), '')
    edit.newEol = eol
    return edit
  }

  range: Range
  newText: string
  newEol: EndOfLine | undefined

  constructor(range: Range, newText: string) {
    this.range = range
    this.newText = newText
  }
}

export class SnippetTextEdit {
  static replace(range: Range, snippet: SnippetString): SnippetTextEdit {
    return new SnippetTextEdit(range, snippet)
  }

  static insert(position: Position, snippet: SnippetString): SnippetTextEdit {
    return new SnippetTextEdit(new Range(position, position), snippet)
  }

  range: Range
  snippet: SnippetString

  constructor(range: Range, snippet: SnippetString) {
    this.range = range
    this.snippet = snippet
  }
}

export class WorkspaceEdit {
  #edits = new Map<string, { uri: Uri; edits: TextEdit[] }>()

  get size(): number {
    return this.#edits.size
  }

  replace(uri: Uri, range: Range, newText: string): void {
    this.#get(uri).push(new TextEdit(range, newText))
  }

  insert(uri: Uri, position: Position, newText: string): void {
    this.#get(uri).push(TextEdit.insert(position, newText))
  }

  delete(uri: Uri, range: Range): void {
    this.#get(uri).push(TextEdit.delete(range))
  }

  has(uri: Uri): boolean {
    return this.#edits.has(uri.toString())
  }

  set(uri: Uri, edits: readonly any[]): void {
    const list = this.#get(uri)
    list.length = 0
    for (const edit of edits || []) {
      list.push(Array.isArray(edit) ? edit[0] : edit)
    }
  }

  get(uri: Uri): TextEdit[] {
    return this.#edits.get(uri.toString())?.edits ?? []
  }

  entries(): [Uri, TextEdit[]][] {
    return [...this.#edits.values()].map(({ uri, edits }) => [uri, edits])
  }

  createFile(): void {}

  deleteFile(): void {}

  renameFile(): void {}

  #get(uri: Uri): TextEdit[] {
    const key = uri.toString()
    let entry = this.#edits.get(key)
    if (!entry) {
      entry = { uri, edits: [] }
      this.#edits.set(key, entry)
    }
    return entry.edits
  }
}

export class SnippetString {
  value: string

  constructor(value = '') {
    this.value = value
  }

  appendText(text: string): SnippetString {
    this.value += text.replaceAll(/[$}\\]/g, '\\$&')
    return this
  }

  appendTabstop(number = 1): SnippetString {
    this.value += `$${number}`
    return this
  }

  appendPlaceholder(value: string | ((snippet: SnippetString) => any), number = 1): SnippetString {
    if (typeof value === 'function') {
      const nested = new SnippetString()
      value(nested)
      this.value += `\${${number}:${nested.value}}`
    } else {
      this.value += `\${${number}:${value}}`
    }
    return this
  }

  appendChoice(values: string[], number = 1): SnippetString {
    this.value += `\${${number}|${values.join(',')}|}`
    return this
  }

  appendVariable(name: string, defaultValue: string | ((snippet: SnippetString) => any)): SnippetString {
    if (typeof defaultValue === 'function') {
      const nested = new SnippetString()
      defaultValue(nested)
      this.value += `\${${name}:${nested.value}}`
    } else {
      this.value += `\${${name}:${defaultValue}}`
    }
    return this
  }
}

export class MarkdownString {
  value: string
  isTrusted: boolean | { enabledCommands: string[] } | undefined
  supportThemeIcons: boolean | undefined
  supportHtml: boolean | undefined
  baseUri: Uri | undefined

  constructor(value = '', supportThemeIcons = false) {
    this.value = value
    this.supportThemeIcons = supportThemeIcons
  }

  appendText(value: string): MarkdownString {
    this.value += value.replaceAll(/[\\`*_{}[\]()#+\-.!]/g, '\\$&')
    return this
  }

  appendMarkdown(value: string): MarkdownString {
    this.value += value
    return this
  }

  appendCodeblock(code: string, language = ''): MarkdownString {
    this.value += `\n\`\`\`${language}\n${code}\n\`\`\`\n`
    return this
  }
}

export const CompletionItemKind = {
  Text: 0,
  Method: 1,
  Function: 2,
  Constructor: 3,
  Field: 4,
  Variable: 5,
  Class: 6,
  Interface: 7,
  Module: 8,
  Property: 9,
  Unit: 10,
  Value: 11,
  Enum: 12,
  Keyword: 13,
  Snippet: 14,
  Color: 15,
  File: 16,
  Reference: 17,
  Folder: 18,
  EnumMember: 19,
  Constant: 20,
  Struct: 21,
  Event: 22,
  Operator: 23,
  TypeParameter: 24,
  User: 25,
  Issue: 26,
} as const
export type CompletionItemKind = (typeof CompletionItemKind)[keyof typeof CompletionItemKind]

export const CompletionItemTag = {
  Deprecated: 1,
} as const
export type CompletionItemTag = (typeof CompletionItemTag)[keyof typeof CompletionItemTag]

export const CompletionTriggerKind = {
  Invoke: 0,
  TriggerCharacter: 1,
  TriggerForIncompleteCompletions: 2,
} as const
export type CompletionTriggerKind = (typeof CompletionTriggerKind)[keyof typeof CompletionTriggerKind]

export class CompletionItem {
  label: string | { label: string; detail?: string; description?: string }
  kind: CompletionItemKind | undefined
  tags: CompletionItemTag[] | undefined
  detail: string | undefined
  documentation: string | MarkdownString | undefined
  sortText: string | undefined
  filterText: string | undefined
  preselect: boolean | undefined
  insertText: string | SnippetString | undefined
  range: Range | { inserting: Range; replacing: Range } | undefined
  commitCharacters: string[] | undefined
  keepWhitespace: boolean | undefined
  additionalTextEdits: TextEdit[] | undefined
  command: any

  constructor(label: string | { label: string }, kind?: CompletionItemKind) {
    this.label = label
    this.kind = kind
  }
}

export class CompletionList {
  isIncomplete: boolean
  items: CompletionItem[]

  constructor(items: CompletionItem[] = [], isIncomplete = false) {
    this.items = items
    this.isIncomplete = isIncomplete
  }
}

export const DiagnosticSeverity = {
  Error: 0,
  Warning: 1,
  Information: 2,
  Hint: 3,
} as const
export type DiagnosticSeverity = (typeof DiagnosticSeverity)[keyof typeof DiagnosticSeverity]

export const DiagnosticTag = {
  Unnecessary: 1,
  Deprecated: 2,
} as const
export type DiagnosticTag = (typeof DiagnosticTag)[keyof typeof DiagnosticTag]

export class Location {
  uri: Uri
  range: Range

  constructor(uri: Uri, rangeOrPosition: Range | Position) {
    this.uri = uri
    this.range = rangeOrPosition instanceof Position ? new Range(rangeOrPosition, rangeOrPosition) : rangeOrPosition
  }
}

export class DiagnosticRelatedInformation {
  location: Location
  message: string

  constructor(location: Location, message: string) {
    this.location = location
    this.message = message
  }
}

export class Diagnostic {
  range: Range
  message: string
  severity: DiagnosticSeverity
  source: string | undefined
  code: string | number | { value: string | number; target: Uri } | undefined
  relatedInformation: DiagnosticRelatedInformation[] | undefined
  tags: DiagnosticTag[] | undefined

  constructor(range: Range, message: string, severity: DiagnosticSeverity = DiagnosticSeverity.Error) {
    this.range = range
    this.message = message
    this.severity = severity
  }
}

export class Hover {
  contents: any[]
  range: Range | undefined

  constructor(contents: any, range?: Range) {
    this.contents = Array.isArray(contents) ? contents : [contents]
    this.range = range
  }
}

export const SymbolKind = {
  File: 0,
  Module: 1,
  Namespace: 2,
  Package: 3,
  Class: 4,
  Method: 5,
  Property: 6,
  Field: 7,
  Constructor: 8,
  Enum: 9,
  Interface: 10,
  Function: 11,
  Variable: 12,
  Constant: 13,
  String: 14,
  Number: 15,
  Boolean: 16,
  Array: 17,
  Object: 18,
  Key: 19,
  Null: 20,
  EnumMember: 21,
  Struct: 22,
  Event: 23,
  Operator: 24,
  TypeParameter: 25,
} as const
export type SymbolKind = (typeof SymbolKind)[keyof typeof SymbolKind]

export const SymbolTag = {
  Deprecated: 1,
} as const
export type SymbolTag = (typeof SymbolTag)[keyof typeof SymbolTag]

export class SymbolInformation {
  name: string
  kind: SymbolKind
  containerName: string
  location: Location
  tags: SymbolTag[] | undefined

  constructor(name: string, kind: SymbolKind, containerNameOrRange: any, locationOrUri?: any, containerName?: string) {
    this.name = name
    this.kind = kind
    if (locationOrUri instanceof Location) {
      this.location = locationOrUri
      this.containerName = containerNameOrRange ?? ''
    } else {
      this.location = new Location(locationOrUri, containerNameOrRange)
      this.containerName = containerName ?? ''
    }
  }
}

export class DocumentSymbol {
  name: string
  detail: string
  kind: SymbolKind
  range: Range
  selectionRange: Range
  children: DocumentSymbol[] = []
  tags: SymbolTag[] | undefined

  constructor(name: string, detail: string, kind: SymbolKind, range: Range, selectionRange: Range) {
    this.name = name
    this.detail = detail
    this.kind = kind
    this.range = range
    this.selectionRange = selectionRange
  }
}

export class CodeActionKind {
  static readonly Empty = new CodeActionKind('')
  static readonly QuickFix = new CodeActionKind('quickfix')
  static readonly Refactor = new CodeActionKind('refactor')
  static readonly RefactorExtract = new CodeActionKind('refactor.extract')
  static readonly RefactorInline = new CodeActionKind('refactor.inline')
  static readonly RefactorMove = new CodeActionKind('refactor.move')
  static readonly RefactorRewrite = new CodeActionKind('refactor.rewrite')
  static readonly Source = new CodeActionKind('source')
  static readonly SourceOrganizeImports = new CodeActionKind('source.organizeImports')
  static readonly SourceFixAll = new CodeActionKind('source.fixAll')
  static readonly Notebook = new CodeActionKind('notebook')

  readonly value: string

  constructor(value: string) {
    this.value = value
  }

  append(part: string): CodeActionKind {
    return new CodeActionKind(this.value ? `${this.value}.${part}` : part)
  }

  intersects(other: CodeActionKind): boolean {
    return this.contains(other) || other.contains(this)
  }

  contains(other: CodeActionKind): boolean {
    return this.value === '' || this.value === other.value || other.value.startsWith(`${this.value}.`)
  }
}

export const CodeActionTriggerKind = {
  Invoke: 1,
  Automatic: 2,
} as const
export type CodeActionTriggerKind = (typeof CodeActionTriggerKind)[keyof typeof CodeActionTriggerKind]

export class CodeAction {
  title: string
  kind: CodeActionKind | undefined
  edit: WorkspaceEdit | undefined
  diagnostics: Diagnostic[] | undefined
  command: any
  isPreferred: boolean | undefined
  disabled: { reason: string } | undefined

  constructor(title: string, kind?: CodeActionKind) {
    this.title = title
    this.kind = kind
  }
}

export class CodeLens {
  range: Range
  command: any

  constructor(range: Range, command?: any) {
    this.range = range
    this.command = command
  }

  get isResolved(): boolean {
    return !!this.command
  }
}

export class DocumentLink {
  range: Range
  target: Uri | undefined
  tooltip: string | undefined

  constructor(range: Range, target?: Uri) {
    this.range = range
    this.target = target
  }
}

export class Color {
  red: number
  green: number
  blue: number
  alpha: number

  constructor(red: number, green: number, blue: number, alpha: number) {
    this.red = red
    this.green = green
    this.blue = blue
    this.alpha = alpha
  }
}

export class ColorInformation {
  range: Range
  color: Color

  constructor(range: Range, color: Color) {
    this.range = range
    this.color = color
  }
}

export class ColorPresentation {
  label: string
  textEdit: TextEdit | undefined
  additionalTextEdits: TextEdit[] | undefined

  constructor(label: string) {
    this.label = label
  }
}

export const FoldingRangeKind = {
  Comment: 1,
  Imports: 2,
  Region: 3,
} as const
export type FoldingRangeKind = (typeof FoldingRangeKind)[keyof typeof FoldingRangeKind]

export class FoldingRange {
  start: number
  end: number
  kind: FoldingRangeKind | undefined

  constructor(start: number, end: number, kind?: FoldingRangeKind) {
    this.start = start
    this.end = end
    this.kind = kind
  }
}

export class SelectionRange {
  range: Range
  parent: SelectionRange | undefined

  constructor(range: Range, parent?: SelectionRange) {
    this.range = range
    this.parent = parent
  }
}

export const DocumentHighlightKind = {
  Text: 0,
  Read: 1,
  Write: 2,
} as const
export type DocumentHighlightKind = (typeof DocumentHighlightKind)[keyof typeof DocumentHighlightKind]

export class DocumentHighlight {
  range: Range
  kind: DocumentHighlightKind

  constructor(range: Range, kind: DocumentHighlightKind = DocumentHighlightKind.Text) {
    this.range = range
    this.kind = kind
  }
}

export class SignatureInformation {
  label: string
  documentation: string | MarkdownString | undefined
  parameters: ParameterInformation[] = []
  activeParameter: number | undefined

  constructor(label: string, documentation?: string | MarkdownString) {
    this.label = label
    this.documentation = documentation
  }
}

export class ParameterInformation {
  label: string | [number, number]
  documentation: string | MarkdownString | undefined

  constructor(label: string | [number, number], documentation?: string | MarkdownString) {
    this.label = label
    this.documentation = documentation
  }
}

export class SignatureHelp {
  signatures: SignatureInformation[] = []
  activeSignature = 0
  activeParameter = 0
}

export const SignatureHelpTriggerKind = {
  Invoke: 1,
  TriggerCharacter: 2,
  ContentChange: 3,
} as const
export type SignatureHelpTriggerKind = (typeof SignatureHelpTriggerKind)[keyof typeof SignatureHelpTriggerKind]

export class InlayHint {
  label: string | any[]
  position: Position
  kind: number | undefined
  tooltip: string | MarkdownString | undefined
  paddingLeft: boolean | undefined
  paddingRight: boolean | undefined
  textEdits: TextEdit[] | undefined

  constructor(position: Position, label: string | any[], kind?: number) {
    this.position = position
    this.label = label
    this.kind = kind
  }
}

export class InlayHintLabelPart {
  value: string

  constructor(value: string) {
    this.value = value
  }
}

export const InlayHintKind = {
  Type: 1,
  Parameter: 2,
} as const
export type InlayHintKind = (typeof InlayHintKind)[keyof typeof InlayHintKind]

export class LinkedEditingRanges {
  ranges: Range[]
  wordPattern: RegExp | undefined

  constructor(ranges: Range[], wordPattern?: RegExp) {
    this.ranges = ranges
    this.wordPattern = wordPattern
  }
}

export class SemanticTokensLegend {
  tokenTypes: string[]
  tokenModifiers: string[]

  constructor(tokenTypes: string[], tokenModifiers: string[] = []) {
    this.tokenTypes = tokenTypes
    this.tokenModifiers = tokenModifiers
  }
}

export class SemanticTokens {
  data: Uint32Array
  resultId: string | undefined

  constructor(data: Uint32Array, resultId?: string) {
    this.data = data
    this.resultId = resultId
  }
}

export class SemanticTokensEdit {
  start: number
  deleteCount: number
  data: Uint32Array | undefined

  constructor(start: number, deleteCount: number, data?: Uint32Array) {
    this.start = start
    this.deleteCount = deleteCount
    this.data = data
  }
}

export class SemanticTokensEdits {
  edits: SemanticTokensEdit[]
  resultId: string | undefined

  constructor(edits: SemanticTokensEdit[], resultId?: string) {
    this.edits = edits
    this.resultId = resultId
  }
}

export class SemanticTokensBuilder {
  #data: number[] = []

  push(...args: number[]): void {
    this.#data.push(...args)
  }

  build(resultId?: string): SemanticTokens {
    return new SemanticTokens(new Uint32Array(this.#data), resultId)
  }
}

export class CallHierarchyItem {
  kind: SymbolKind
  name: string
  detail: string
  uri: Uri
  range: Range
  selectionRange: Range

  constructor(kind: SymbolKind, name: string, detail: string, uri: Uri, range: Range, selectionRange: Range) {
    this.kind = kind
    this.name = name
    this.detail = detail
    this.uri = uri
    this.range = range
    this.selectionRange = selectionRange
  }
}

export class CallHierarchyIncomingCall {
  from: CallHierarchyItem
  fromRanges: Range[]

  constructor(from: CallHierarchyItem, fromRanges: Range[]) {
    this.from = from
    this.fromRanges = fromRanges
  }
}

export class CallHierarchyOutgoingCall {
  to: CallHierarchyItem
  fromRanges: Range[]

  constructor(to: CallHierarchyItem, fromRanges: Range[]) {
    this.to = to
    this.fromRanges = fromRanges
  }
}

export class TypeHierarchyItem {
  kind: SymbolKind
  name: string
  detail: string
  uri: Uri
  range: Range
  selectionRange: Range

  constructor(kind: SymbolKind, name: string, detail: string, uri: Uri, range: Range, selectionRange: Range) {
    this.kind = kind
    this.name = name
    this.detail = detail
    this.uri = uri
    this.range = range
    this.selectionRange = selectionRange
  }
}

export class InlineValueText {
  range: Range
  text: string

  constructor(range: Range, text: string) {
    this.range = range
    this.text = text
  }
}

export class InlineValueVariableLookup {
  range: Range
  variableName: string | undefined
  caseSensitiveLookup: boolean

  constructor(range: Range, variableName?: string, caseSensitiveLookup: boolean = true) {
    this.range = range
    this.variableName = variableName
    this.caseSensitiveLookup = caseSensitiveLookup
  }
}

export class InlineValueEvaluatableExpression {
  range: Range
  expression: string | undefined

  constructor(range: Range, expression?: string) {
    this.range = range
    this.expression = expression
  }
}

export class InlineCompletionItem {
  insertText: string | SnippetString
  range: Range | undefined
  command: any | undefined

  constructor(insertText: string | SnippetString, range?: Range, command?: any) {
    this.insertText = insertText
    this.range = range
    this.command = command
  }
}

export class InlineCompletionList {
  items: InlineCompletionItem[]

  constructor(items: InlineCompletionItem[]) {
    this.items = items
  }
}

export class DocumentDropEdit {
  insertText: string | SnippetString

  constructor(insertText: string | SnippetString) {
    this.insertText = insertText
  }
}

export class DocumentPasteEdit {
  insertText: string | SnippetString
  title: string
  kind: any

  constructor(insertText: string | SnippetString, title: string, kind: any) {
    this.insertText = insertText
    this.title = title
    this.kind = kind
  }
}

export class DocumentDropOrPasteEditKind {
  static readonly Empty = new DocumentDropOrPasteEditKind('')
  static readonly Text = new DocumentDropOrPasteEditKind('text')

  value: string

  constructor(value: string) {
    this.value = value
  }

  append(part: string): DocumentDropOrPasteEditKind {
    return new DocumentDropOrPasteEditKind(this.value ? `${this.value}.${part}` : part)
  }
}

export class EvaluatableExpression {
  range: Range
  expression: string | undefined

  constructor(range: Range, expression?: string) {
    this.range = range
    this.expression = expression
  }
}

export class ThemeColor {
  id: string

  constructor(id: string) {
    this.id = id
  }
}

export class ThemeIcon {
  static readonly File = new ThemeIcon('file')
  static readonly Folder = new ThemeIcon('folder')

  id: string
  color: ThemeColor | undefined

  constructor(id: string, color?: ThemeColor) {
    this.id = id
    this.color = color
  }
}

export class TreeItem {
  label: any
  collapsibleState: number | undefined

  constructor(label: any, collapsibleState?: number) {
    this.label = label
    this.collapsibleState = collapsibleState
  }
}

export class RelativePattern {
  baseUri: Uri
  base: string
  pattern: string

  constructor(base: any, pattern: string) {
    if (typeof base === 'string') {
      this.baseUri = Uri.file(base)
    } else if (base && 'uri' in base) {
      this.baseUri = base.uri
    } else {
      this.baseUri = base
    }
    this.base = this.baseUri.fsPath
    this.pattern = pattern
  }
}

export class TabInputText {
  uri: Uri

  constructor(uri: Uri) {
    this.uri = uri
  }
}

export class TabInputTextDiff {
  original: Uri
  modified: Uri

  constructor(original: Uri, modified: Uri) {
    this.original = original
    this.modified = modified
  }
}

export class TabInputCustom {
  uri: Uri
  viewType: string

  constructor(uri: Uri, viewType: string) {
    this.uri = uri
    this.viewType = viewType
  }
}

export class TabInputNotebook {
  uri: Uri
  notebookType: string

  constructor(uri: Uri, notebookType: string) {
    this.uri = uri
    this.notebookType = notebookType
  }
}

export class TabInputNotebookDiff {
  original: Uri
  modified: Uri
  notebookType: string

  constructor(original: Uri, modified: Uri, notebookType: string) {
    this.original = original
    this.modified = modified
    this.notebookType = notebookType
  }
}

export class TabInputWebview {
  viewType: string

  constructor(viewType: string) {
    this.viewType = viewType
  }
}

export class TabInputTerminal {}

export class NotebookCellOutputItem {
  static text(value: string, mime = 'text/plain'): NotebookCellOutputItem {
    return new NotebookCellOutputItem(new TextEncoder().encode(value), mime)
  }

  static json(value: unknown, mime = 'text/x-json'): NotebookCellOutputItem {
    return NotebookCellOutputItem.text(JSON.stringify(value, undefined, '\t'), mime)
  }

  static stdout(value: string): NotebookCellOutputItem {
    return NotebookCellOutputItem.text(value, 'application/vnd.code.notebook.stdout')
  }

  static stderr(value: string): NotebookCellOutputItem {
    return NotebookCellOutputItem.text(value, 'application/vnd.code.notebook.stderr')
  }

  static error(value: Error): NotebookCellOutputItem {
    const error = { message: value?.message, name: value?.name, stack: value?.stack }
    return NotebookCellOutputItem.json(error, 'application/vnd.code.notebook.error')
  }

  data: Uint8Array
  mime: string

  constructor(data: Uint8Array, mime: string) {
    this.data = data
    this.mime = mime
  }
}

export class NotebookRange {
  start: number
  end: number

  constructor(start: number, end: number) {
    this.start = start
    this.end = end
  }
}

export class FileSystemError extends Error {
  static FileNotFound(messageOrUri?: string | Uri): FileSystemError {
    return new FileSystemError(messageOrUri, 'FileNotFound')
  }

  static FileExists(messageOrUri?: string | Uri): FileSystemError {
    return new FileSystemError(messageOrUri, 'FileExists')
  }

  static FileNotADirectory(messageOrUri?: string | Uri): FileSystemError {
    return new FileSystemError(messageOrUri, 'FileNotADirectory')
  }

  static FileIsADirectory(messageOrUri?: string | Uri): FileSystemError {
    return new FileSystemError(messageOrUri, 'FileIsADirectory')
  }

  static NoPermissions(messageOrUri?: string | Uri): FileSystemError {
    return new FileSystemError(messageOrUri, 'NoPermissions')
  }

  static Unavailable(messageOrUri?: string | Uri): FileSystemError {
    return new FileSystemError(messageOrUri, 'Unavailable')
  }

  readonly code: string

  constructor(messageOrUri?: string | Uri, code = 'Unknown') {
    super(typeof messageOrUri === 'string' ? messageOrUri : messageOrUri?.toString())
    this.code = code
    this.name = `${code} (FileSystemError)`
  }
}

export const FileType = {
  Unknown: 0,
  File: 1,
  Directory: 2,
  SymbolicLink: 64,
} as const
export type FileType = (typeof FileType)[keyof typeof FileType]

export class TextDocumentChangeReason {}

// Enums used by the bundled VS Code extensions. Bundlers copy the module's own
// properties (`__importStar`), so these must exist instead of relying on stubs.
export const UIKind = { Desktop: 1, Web: 2 } as const
export const ViewColumn = { Active: -1, Beside: -2, One: 1, Two: 2, Three: 3 } as const
export const StatusBarAlignment = { Left: 1, Right: 2 } as const
export const ProgressLocation = { SourceControl: 1, Window: 10, Notification: 15 } as const
export const ConfigurationTarget = { Global: 1, Workspace: 2, WorkspaceFolder: 3 } as const
export const TextEditorRevealType = { Default: 0, InCenter: 1, InCenterIfOutsideViewport: 2, AtTop: 3 } as const
export const DecorationRangeBehavior = { OpenOpen: 0, ClosedClosed: 1, OpenClosed: 2, ClosedOpen: 3 } as const
export const OverviewRulerLane = { Left: 1, Center: 2, Right: 4, Full: 7 } as const
export const ExtensionKind = { UI: 1, Workspace: 2 } as const
export const ExtensionMode = { Production: 1, Development: 2, Test: 3 } as const
export const LogLevel = { Off: 0, Trace: 1, Debug: 2, Info: 3, Warning: 4, Error: 5 } as const
export const TreeItemCollapsibleState = { None: 0, Collapsed: 1, Expanded: 2 } as const
export const QuickPickItemKind = { Separator: -1, Default: 0 } as const
export const TaskScope = { Global: 1, Workspace: 2 } as const
export const TaskRevealKind = { Always: 1, Silent: 2, Never: 3 } as const
export const TaskPanelKind = { Shared: 1, Dedicated: 2, New: 3 } as const
export const LanguageStatusSeverity = { Information: 0, Warning: 1, Error: 2 } as const
export const TextDocumentSaveReason = { Manual: 1, AfterDelay: 2, FocusOut: 3 } as const
export const FileChangeType = { Changed: 1, Created: 2, Deleted: 3 } as const
export const IndentAction = { None: 0, Indent: 1, IndentOutdent: 2, Outdent: 3 } as const
export const ColorThemeKind = { Light: 1, Dark: 2, HighContrast: 3, HighContrastLight: 4 } as const
export const NotebookCellKind = { Markup: 1, Code: 2 } as const
export const EnvironmentVariableMutatorType = { Replace: 1, Append: 2, Prepend: 3 } as const
export const TextEditorSelectionChangeKind = { Keyboard: 1, Mouse: 2, Command: 3 } as const
export const TextDocumentChangeReasonKind = { Undo: 1, Redo: 2 } as const
export const InlineCompletionTriggerKind = { Invoke: 0, Automatic: 1 } as const
export const DocumentPasteTriggerKind = { Automatic: 0, PasteAs: 1 } as const

export class TaskGroup {
  static readonly Clean = new TaskGroup('clean', 'Clean')
  static readonly Build = new TaskGroup('build', 'Build')
  static readonly Rebuild = new TaskGroup('rebuild', 'Rebuild')
  static readonly Test = new TaskGroup('test', 'Test')
  readonly id: string
  readonly label: string

  constructor(id: string, label: string) {
    this.id = id
    this.label = label
  }
}

export class ShellExecution {
  readonly args: unknown[]

  constructor(...args: unknown[]) {
    this.args = args
  }
}

export class ProcessExecution {
  readonly args: unknown[]

  constructor(...args: unknown[]) {
    this.args = args
  }
}

export class CustomExecution {
  readonly args: unknown[]

  constructor(...args: unknown[]) {
    this.args = args
  }
}

export class Task {
  readonly args: unknown[]
  group: TaskGroup | undefined

  constructor(...args: unknown[]) {
    this.args = args
  }
}
