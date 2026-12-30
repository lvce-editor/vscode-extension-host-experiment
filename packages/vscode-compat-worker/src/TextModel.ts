// Text and positions the way VS Code's host sees them: lines without end-of-line
// characters, one end-of-line sequence per document, one-based positions.
export interface Position {
  readonly lineNumber: number
  readonly column: number
}

export interface Range {
  readonly startLineNumber: number
  readonly startColumn: number
  readonly endLineNumber: number
  readonly endColumn: number
}

export interface TextModel {
  // The text as Lvce Editor sent it. Lvce Editor's offsets refer to it.
  readonly text: string
  readonly lines: readonly string[]
  readonly eol: '\n' | '\r\n'
}

const lineBreak = /\r\n|\r|\n/

export const createTextModel = (text: string): TextModel => {
  return { eol: text.includes('\r\n') ? '\r\n' : '\n', lines: text.split(lineBreak), text }
}

export const getModelText = (model: TextModel): string => model.lines.join(model.eol)

export const positionAt = (model: TextModel, offset: number): Position => {
  const before = model.text.slice(0, Math.max(0, offset)).split(lineBreak)
  return { column: before.at(-1)!.length + 1, lineNumber: before.length }
}

export const offsetAt = (model: TextModel, { column, lineNumber }: Position): number => {
  let offset = 0
  for (let i = 1; i < lineNumber && i <= model.lines.length; i++) {
    offset += model.lines[i - 1].length
    offset += model.text.startsWith('\r\n', offset) ? 2 : 1
  }
  const line = model.lines[Math.min(lineNumber, model.lines.length) - 1]
  return Math.min(offset + Math.min(column - 1, line.length), model.text.length)
}

export interface TextChange {
  readonly rangeOffset: number
  readonly rangeLength: number
  readonly text: string
  readonly range: Range
}

const isLowSurrogate = (code: number): boolean => code >= 0xdc_00 && code <= 0xdf_ff

// The smallest single replacement that turns one text into the other.
export const getTextChange = (before: TextModel, after: TextModel): TextChange | undefined => {
  const oldText = getModelText(before)
  const newText = getModelText(after)
  if (oldText === newText) {
    return undefined
  }
  const max = Math.min(oldText.length, newText.length)
  let start = 0
  while (start < max && oldText[start] === newText[start]) {
    start++
  }
  let end = 0
  while (end < max - start && oldText[oldText.length - 1 - end] === newText[newText.length - 1 - end]) {
    end++
  }
  // Do not cut a surrogate pair or \r\n in half.
  const splitsPair = (text: string, offset: number): boolean =>
    offset > 0 &&
    offset < text.length &&
    (isLowSurrogate(text.charCodeAt(offset)) || (text[offset] === '\n' && text[offset - 1] === '\r'))
  if (splitsPair(oldText, start) || splitsPair(newText, start)) {
    start--
  }
  if (end > 0 && (splitsPair(oldText, oldText.length - end) || splitsPair(newText, newText.length - end))) {
    end--
  }
  const normalized: TextModel = { ...before, text: oldText }
  const startPosition = positionAt(normalized, start)
  const endPosition = positionAt(normalized, oldText.length - end)
  return {
    range: {
      endColumn: endPosition.column,
      endLineNumber: endPosition.lineNumber,
      startColumn: startPosition.column,
      startLineNumber: startPosition.lineNumber,
    },
    rangeLength: oldText.length - end - start,
    rangeOffset: start,
    text: newText.slice(start, newText.length - end),
  }
}

// Moves a position of an older text to the matching place in the current one.
export const mapOffset = (before: TextModel, after: TextModel, offset: number): number => {
  if (before.text === after.text) {
    return offset
  }
  const max = Math.min(before.text.length, after.text.length)
  let start = 0
  while (start < max && before.text[start] === after.text[start]) {
    start++
  }
  if (offset <= start) {
    return offset
  }
  return Math.max(start, offset + after.text.length - before.text.length)
}
