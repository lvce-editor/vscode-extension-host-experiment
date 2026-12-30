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
