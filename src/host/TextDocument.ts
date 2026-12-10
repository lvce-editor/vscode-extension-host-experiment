import { EndOfLine, Position, Range, Uri } from './VscodeTypes.ts'

const getLineStarts = (text: string): number[] => {
  const starts = [0]
  for (let i = 0; i < text.length; i++) {
    const char = text.charCodeAt(i)
    if (char === 13 /* \r */) {
      if (text.charCodeAt(i + 1) === 10 /* \n */) {
        i++
      }
      starts.push(i + 1)
    } else if (char === 10 /* \n */) {
      starts.push(i + 1)
    }
  }
  return starts
}

const wordPattern = /(-?\d*\.\d\w*)|([^`~!@#$%^&*()\-=+[{\]}\\|;:'",.<>/?\s]+)/g

export interface TextLine {
  readonly lineNumber: number
  readonly text: string
  readonly range: Range
  readonly rangeIncludingLineBreak: Range
  readonly firstNonWhitespaceCharacterIndex: number
  readonly isEmptyOrWhitespace: boolean
}

// A minimal implementation of vscode.TextDocument backed by a string.
export class TextDocument {
  readonly uri: Uri
  languageId: string
  version: number
  isClosed = false
  readonly isUntitled: boolean
  readonly encoding = 'utf8'
  #text: string
  #lineStarts: number[]

  constructor(uri: Uri, languageId: string, version: number, text: string) {
    this.uri = uri
    this.languageId = languageId
    this.version = version
    this.isUntitled = uri.scheme === 'untitled'
    this.#text = text
    this.#lineStarts = getLineStarts(text)
  }

  get fileName(): string {
    return this.uri.fsPath
  }

  get isDirty(): boolean {
    return false
  }

  get eol(): EndOfLine {
    return this.#text.includes('\r\n') ? EndOfLine.CRLF : EndOfLine.LF
  }

  get lineCount(): number {
    return this.#lineStarts.length
  }

  setText(text: string, version: number): void {
    this.#text = text
    this.#lineStarts = getLineStarts(text)
    this.version = version
  }

  save(): Promise<boolean> {
    return Promise.resolve(true)
  }

  getText(range?: Range): string {
    if (!range) {
      return this.#text
    }
    return this.#text.slice(this.offsetAt(range.start), this.offsetAt(range.end))
  }

  lineAt(lineOrPosition: number | Position): TextLine {
    const lineNumber = typeof lineOrPosition === 'number' ? lineOrPosition : lineOrPosition.line
    if (lineNumber < 0 || lineNumber >= this.lineCount) {
      throw new Error(`Illegal value for line: ${lineNumber}`)
    }
    const start = this.#lineStarts[lineNumber]
    const nextStart = lineNumber + 1 < this.lineCount ? this.#lineStarts[lineNumber + 1] : this.#text.length
    const lineWithBreak = this.#text.slice(start, nextStart)
    const text = lineWithBreak.replace(/\r?\n$|\r$/, '')
    const firstNonWhitespaceCharacterIndex = /^\s*/.exec(text)![0].length
    return {
      firstNonWhitespaceCharacterIndex,
      isEmptyOrWhitespace: firstNonWhitespaceCharacterIndex === text.length,
      lineNumber,
      range: new Range(lineNumber, 0, lineNumber, text.length),
      rangeIncludingLineBreak:
        lineNumber + 1 < this.lineCount
          ? new Range(lineNumber, 0, lineNumber + 1, 0)
          : new Range(lineNumber, 0, lineNumber, text.length),
      text,
    }
  }

  offsetAt(position: Position): number {
    const position2 = this.validatePosition(position)
    return this.#lineStarts[position2.line] + position2.character
  }

  positionAt(offset: number): Position {
    const clamped = Math.max(0, Math.min(Math.floor(offset), this.#text.length))
    let low = 0
    let high = this.#lineStarts.length - 1
    while (low < high) {
      const mid = Math.ceil((low + high) / 2)
      if (this.#lineStarts[mid] > clamped) {
        high = mid - 1
      } else {
        low = mid
      }
    }
    const lineText = this.lineAt(low).text
    return new Position(low, Math.min(clamped - this.#lineStarts[low], lineText.length))
  }

  validatePosition(position: Position): Position {
    if (position.line < 0) {
      return new Position(0, 0)
    }
    if (position.line >= this.lineCount) {
      const lastLine = this.lineCount - 1
      return new Position(lastLine, this.lineAt(lastLine).text.length)
    }
    const lineLength = this.lineAt(position.line).text.length
    if (position.character > lineLength) {
      return new Position(position.line, lineLength)
    }
    return position
  }

  validateRange(range: Range): Range {
    const start = this.validatePosition(range.start)
    const end = this.validatePosition(range.end)
    if (start === range.start && end === range.end) {
      return range
    }
    return new Range(start, end)
  }

  getWordRangeAtPosition(position: Position, regex?: RegExp): Range | undefined {
    const validPosition = this.validatePosition(position)
    const { text } = this.lineAt(validPosition.line)
    const pattern = new RegExp(
      (regex ?? wordPattern).source,
      (regex?.flags ?? 'g').includes('g') ? (regex?.flags ?? 'g') : `${regex?.flags ?? ''}g`,
    )
    for (const match of text.matchAll(pattern)) {
      const start = match.index
      const end = start + match[0].length
      if (start <= validPosition.character && validPosition.character <= end && match[0].length > 0) {
        return new Range(validPosition.line, start, validPosition.line, end)
      }
    }
    return undefined
  }
}
