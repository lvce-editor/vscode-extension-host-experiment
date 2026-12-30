// Lvce Editor inserts plain text, so snippet syntax is reduced to the text of
// its placeholders: `${1:div}>$0</${1}>` becomes `div></div>`.
export type SnippetVariables = Readonly<Record<string, string>>

const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

const toPascalCase = (text: string): string => (text.match(/[A-Za-z0-9]+/g) ?? []).map(capitalize).join('')

const modifiers: Readonly<Record<string, (text: string) => string>> = {
  camelcase: (text) => toPascalCase(text).replace(/^./, (char) => char.toLowerCase()),
  capitalize,
  downcase: (text) => text.toLowerCase(),
  pascalcase: toPascalCase,
  upcase: (text) => text.toUpperCase(),
}

// The part after the regular expression of `${NAME/regex/format/flags}`.
const applyFormat = (format: string, groups: readonly (string | undefined)[]): string => {
  return format.replaceAll(
    /\$(\d+)|\$\{(\d+)(?::(?:\/(\w+)|\+([^}]*)|\?([^:}]*):([^}]*)|-?([^}]*)))?\}|\\(.)/g,
    (_match, plain, index, modifier, ifValue, whenTrue, whenFalse, elseValue, escaped) => {
      if (escaped !== undefined) {
        return escaped === 'n' ? '\n' : escaped
      }
      const value = groups[Number(plain ?? index)] ?? ''
      if (modifier) {
        return modifiers[modifier]?.(value) ?? value
      }
      if (ifValue !== undefined) {
        return value ? ifValue : ''
      }
      if (whenTrue !== undefined) {
        return value ? whenTrue : whenFalse
      }
      return value || (elseValue ?? '')
    },
  )
}

const applyTransform = (value: string, regex: string, format: string, flags: string): string => {
  try {
    return value.replace(new RegExp(regex, flags), (...args) => {
      const end = args.findIndex((arg) => typeof arg === 'number')
      return applyFormat(format, args.slice(0, end))
    })
  } catch {
    // A regular expression that JavaScript does not know.
    return value
  }
}

const transformPattern = /^\$\{(\d+|[A-Za-z_]\w*)\/((?:\\.|[^\\/])*)\/((?:\\.|\$\{[^}]*\}|[^\\/])*)\/([a-z]*)\}/

export const snippetToText = (snippet: string, variables: SnippetVariables = {}): string => {
  const placeholderValues = new Map<string, string>()
  const getValue = (name: string): string => placeholderValues.get(name) ?? variables[name] ?? ''
  let i = 0
  const parse = (end: string): string => {
    let text = ''
    while (i < snippet.length) {
      const char = snippet[i]
      // As in VS Code, other characters keep the backslash before them: `\begin`.
      if (char === '\\' && /[$}\\]/.test(snippet[i + 1] ?? '')) {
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
          text += getValue(tabstop[1])
          continue
        }
        if (snippet[i + 1] === '{') {
          const transform = transformPattern.exec(snippet.slice(i))
          if (transform) {
            i += transform[0].length
            const [, name, regex, format, flags] = transform
            text += applyTransform(getValue(name), regex, format, flags)
            continue
          }
          const header = /^\$\{(\d+|[A-Za-z_]\w*)([:|}])/.exec(snippet.slice(i))
          if (header) {
            i += header[0].length
            const [, name, separator] = header
            if (separator === '}') {
              text += getValue(name)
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
            const fallback = parse('}')
            i++
            // `${TM_SELECTED_TEXT:default}`: a variable with a value wins over its default.
            const value = variables[name] || fallback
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
  return parse('')
}
