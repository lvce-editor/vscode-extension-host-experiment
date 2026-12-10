// Converts between Lvce Editor's language feature protocol (offsets and
// row/column indices) and the VS Code provider API.
import type { ExtensionHost } from './ExtensionHost.ts'
import type { TextDocument } from './TextDocument.ts'
import * as Types from './VscodeTypes.ts'

// Lvce Editor's completion item kinds (completion-worker EditorCompletionType).
export const LvceCompletionKind = {
  Property: 1,
  Value: 2,
  Function: 3,
  Variable: 4,
  Keyword: 5,
  Folder: 6,
  File: 7,
  Field: 8,
} as const

export interface LvceCompletionItem {
  readonly label: string
  readonly kind: number
  readonly flags: number
  readonly snippet: string
  readonly detail?: string
  readonly replacementRange?: { readonly startOffset: number; readonly endOffset: number }
}

export interface LvceDiagnostic {
  readonly rowIndex: number
  readonly columnIndex: number
  readonly endRowIndex: number
  readonly endColumnIndex: number
  readonly message: string
  readonly source?: string
  readonly code?: string | number
  readonly type: 'error' | 'warning' | 'info' | 'hint'
}

const toLvceKind = (kind: number | undefined): number => {
  const { CompletionItemKind } = Types
  switch (kind) {
    case CompletionItemKind.Method:
    case CompletionItemKind.Function:
    case CompletionItemKind.Constructor:
      return LvceCompletionKind.Function
    case CompletionItemKind.Variable:
    case CompletionItemKind.Constant:
      return LvceCompletionKind.Variable
    case CompletionItemKind.Field:
      return LvceCompletionKind.Field
    case CompletionItemKind.Keyword:
      return LvceCompletionKind.Keyword
    case CompletionItemKind.Folder:
      return LvceCompletionKind.Folder
    case CompletionItemKind.File:
      return LvceCompletionKind.File
    case CompletionItemKind.Property:
    case CompletionItemKind.Class:
    case CompletionItemKind.Interface:
    case CompletionItemKind.Module:
      return LvceCompletionKind.Property
    default:
      return LvceCompletionKind.Value
  }
}

// Lvce Editor inserts plain text, so snippet syntax is reduced to the text of
// its placeholders: `${1:div}>$0</${1}>` becomes `div></div>`.
export const snippetToText = (snippet: string): string => {
  const placeholderValues = new Map<string, string>()
  let result = ''
  let i = 0
  const parse = (end: string): string => {
    let text = ''
    while (i < snippet.length) {
      const char = snippet[i]
      if (char === '\\' && i + 1 < snippet.length) {
        text += snippet[i + 1]
        i += 2
        continue
      }
      if (end && char === end) {
        return text
      }
      if (char === '$') {
        const tabstop = /^\$(\d+|[A-Za-z_]\w*)/.exec(snippet.slice(i))
        if (tabstop) {
          i += tabstop[0].length
          text += placeholderValues.get(tabstop[1]) ?? ''
          continue
        }
        if (snippet[i + 1] === '{') {
          const header = /^\$\{(\d+|[A-Za-z_]\w*)([:|}])/.exec(snippet.slice(i))
          if (header) {
            i += header[0].length
            const [, name, separator] = header
            if (separator === '}') {
              text += placeholderValues.get(name) ?? ''
              continue
            }
            if (separator === '|') {
              const close = snippet.indexOf('|}', i)
              const choices = snippet.slice(i, close === -1 ? undefined : close).split(',')
              i = close === -1 ? snippet.length : close + 2
              placeholderValues.set(name, choices[0] ?? '')
              text += choices[0] ?? ''
              continue
            }
            const value = parse('}')
            i++
            if (!placeholderValues.has(name)) {
              placeholderValues.set(name, value)
            }
            text += value
            continue
          }
        }
      }
      text += char
      i++
    }
    return text
  }
  result = parse('')
  return result
}

const getInsertText = (item: Types.CompletionItem, label: string): string => {
  const textEdit = (item as any).textEdit
  const insertText = item.insertText ?? textEdit?.newText ?? label
  if (insertText instanceof Types.SnippetString) {
    return snippetToText(insertText.value)
  }
  if (typeof insertText === 'object' && insertText && 'value' in insertText) {
    return snippetToText(String((insertText as { value: string }).value))
  }
  return String(insertText)
}

const getReplacementRange = (
  document: TextDocument,
  item: Types.CompletionItem,
): { readonly startOffset: number; readonly endOffset: number } | undefined => {
  const range = item.range
  if (!range) {
    return undefined
  }
  const replacing = range instanceof Types.Range ? range : range.replacing || range.inserting
  if (!replacing) {
    return undefined
  }
  return { endOffset: document.offsetAt(replacing.end), startOffset: document.offsetAt(replacing.start) }
}

export const toLvceCompletionItem = (document: TextDocument, item: Types.CompletionItem): LvceCompletionItem => {
  const label = typeof item.label === 'string' ? item.label : item.label.label
  const replacementRange = getReplacementRange(document, item)
  return {
    flags: 0,
    kind: toLvceKind(item.kind),
    label,
    snippet: getInsertText(item, label),
    ...(item.detail && { detail: item.detail }),
    ...(replacementRange && { replacementRange }),
  }
}

const sortItems = (items: Types.CompletionItem[]): Types.CompletionItem[] => {
  const getSortText = (item: Types.CompletionItem) =>
    item.sortText ?? (typeof item.label === 'string' ? item.label : item.label.label)
  return [...items].sort((a, b) => getSortText(a).localeCompare(getSortText(b)))
}

// How long to wait for an activated extension to register its providers.
const providerTimeout = 5000

const isTriggerCharacterRequest = (
  text: string,
  offset: number,
  triggerCharacters: readonly string[],
): string | undefined => {
  const previous = text[offset - 1]
  return previous && triggerCharacters.includes(previous) ? previous : undefined
}

export const provideCompletions = async (
  host: ExtensionHost,
  uri: string,
  languageId: string,
  text: string,
  offset: number,
): Promise<LvceCompletionItem[]> => {
  await host.activateByEvent(`onLanguage:${languageId}`)
  const document = host.openDocument(uri, languageId, text)
  const position = document.positionAt(offset)
  const items: Types.CompletionItem[] = []
  const source = new Types.CancellationTokenSource()
  for (const registration of await host.waitForProviders<any>('completion', document, providerTimeout)) {
    const triggerCharacter = isTriggerCharacterRequest(text, offset, registration.extra)
    const context = triggerCharacter
      ? { triggerCharacter, triggerKind: Types.CompletionTriggerKind.TriggerCharacter }
      : { triggerCharacter: undefined, triggerKind: Types.CompletionTriggerKind.Invoke }
    try {
      const result = await registration.provider.provideCompletionItems(document, position, source.token, context)
      if (!result) {
        continue
      }
      items.push(...(Array.isArray(result) ? result : result.items || []))
    } catch (error) {
      host.log(`[vscode-extension-host] completion provider failed: ${error?.stack || error}`)
    }
  }
  return sortItems(items).map((item) => toLvceCompletionItem(document, item))
}

const toLvceSeverity = (severity: number): LvceDiagnostic['type'] => {
  switch (severity) {
    case Types.DiagnosticSeverity.Warning:
      return 'warning'
    case Types.DiagnosticSeverity.Information:
      return 'info'
    case Types.DiagnosticSeverity.Hint:
      return 'hint'
    default:
      return 'error'
  }
}

export const toLvceDiagnostic = (diagnostic: Types.Diagnostic): LvceDiagnostic => {
  const code = typeof diagnostic.code === 'object' && diagnostic.code ? diagnostic.code.value : diagnostic.code
  return {
    columnIndex: diagnostic.range.start.character,
    endColumnIndex: diagnostic.range.end.character,
    endRowIndex: diagnostic.range.end.line,
    message: diagnostic.message,
    rowIndex: diagnostic.range.start.line,
    type: toLvceSeverity(diagnostic.severity),
    ...(diagnostic.source && { source: diagnostic.source }),
    ...(code !== undefined && { code }),
  }
}

export interface DiagnosticsOptions {
  // How long to wait for the first diagnostics update after a change.
  readonly timeout?: number
  // How long diagnostics must stay unchanged before they are returned.
  readonly settleTime?: number
}

// VS Code extensions publish diagnostics asynchronously, through
// DiagnosticCollection.set. This synchronizes the document, then waits until
// diagnostics for it have been published and stopped changing.
export const provideDiagnostics = async (
  host: ExtensionHost,
  uri: string,
  languageId: string,
  text: string,
  { settleTime = 750, timeout = 15_000 }: DiagnosticsOptions = {},
): Promise<LvceDiagnostic[]> => {
  await host.activateByEvent(`onLanguage:${languageId}`)
  const { promise, resolve } = Promise.withResolvers<void>()
  let settleTimer: NodeJS.Timeout | undefined
  const listener = host.onDidChangeDiagnostics.event(({ uris }) => {
    if (uris.some((changed) => changed.toString() === uri)) {
      clearTimeout(settleTimer)
      settleTimer = setTimeout(resolve, settleTime)
    }
  })
  const timeoutTimer = setTimeout(resolve, timeout)
  try {
    const before = host.documents.get(uri)
    const after = host.openDocument(uri, languageId, text)
    if (before && before.version === after.version && host.diagnosticCollections.size > 0) {
      // Unchanged document: diagnostics are already current.
      resolve()
    }
    await promise
  } finally {
    clearTimeout(settleTimer)
    clearTimeout(timeoutTimer)
    listener.dispose()
  }
  return host.getDiagnostics(uri).map(toLvceDiagnostic)
}

export const provideHover = async (
  host: ExtensionHost,
  uri: string,
  languageId: string,
  text: string,
  offset: number,
): Promise<{ documentation: string; documentationFormat: 'markdown' } | undefined> => {
  await host.activateByEvent(`onLanguage:${languageId}`)
  const document = host.openDocument(uri, languageId, text)
  const position = document.positionAt(offset)
  const source = new Types.CancellationTokenSource()
  for (const registration of await host.waitForProviders<any>('HoverProvider', document, providerTimeout)) {
    const hover = await registration.provider.provideHover(document, position, source.token)
    if (hover) {
      const parts = hover.contents.map((content: any) => (typeof content === 'string' ? content : content.value))
      return { documentation: parts.join('\n\n'), documentationFormat: 'markdown' }
    }
  }
  return undefined
}
