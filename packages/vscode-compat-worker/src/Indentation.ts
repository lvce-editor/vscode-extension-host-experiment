// The indentation of a file, like VS Code's `editor.detectIndentation`. Files without
// indented lines get Lvce Editor's default.
export interface Indentation {
  readonly insertSpaces: boolean
  readonly tabSize: number
}

const defaultIndentation: Indentation = { insertSpaces: true, tabSize: 2 }

const maxLines = 10_000

const getIndent = (line: string): string => /^[\t ]*/.exec(line)![0]

export const detectIndentation = (lines: readonly string[]): Indentation => {
  let tabs = 0
  let spaces = 0
  let previous = 0
  // How often a line is this many spaces deeper or less deep than the one before it.
  const steps = new Map<number, number>()
  for (const line of lines.slice(0, maxLines)) {
    if (!line.trim()) {
      continue
    }
    const indent = getIndent(line)
    if (indent.includes('\t')) {
      tabs++
      continue
    }
    spaces += indent ? 1 : 0
    const step = Math.abs(indent.length - previous)
    if (step >= 2 && step <= 8) {
      steps.set(step, (steps.get(step) ?? 0) + 1)
    }
    previous = indent.length
  }
  if (tabs > spaces) {
    return { ...defaultIndentation, insertSpaces: false }
  }
  const [tabSize] = [...steps].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0] ?? [defaultIndentation.tabSize]
  return { insertSpaces: true, tabSize }
}

// Snippets are indented with tabs. The lines after the first one also get the
// indentation of the line that the snippet is inserted in.
export const indentSnippet = (text: string, lineBefore: string, { insertSpaces, tabSize }: Indentation): string => {
  const indented = insertSpaces ? text.replaceAll('\t', ' '.repeat(tabSize)) : text
  return indented.replaceAll(/\r?\n/g, `\n${getIndent(lineBefore)}`)
}
