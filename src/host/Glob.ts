// Converts the glob subset used by document selectors and file watchers
// (`**`, `*`, `?`, `{a,b}` and character classes) to a regular expression.
export const globToRegExp = (glob: string): RegExp => {
  let source = ''
  let inGroup = false
  for (let i = 0; i < glob.length; i++) {
    const char = glob[i]
    switch (char) {
      case '*':
        if (glob[i + 1] === '*') {
          i++
          if (glob[i + 1] === '/') {
            i++
            source += '(?:.*/)?'
          } else {
            source += '.*'
          }
        } else {
          source += '[^/]*'
        }
        break
      case '?':
        source += '[^/]'
        break
      case '{':
        inGroup = true
        source += '(?:'
        break
      case '}':
        inGroup = false
        source += ')'
        break
      case ',':
        source += inGroup ? '|' : ','
        break
      case '[':
      case ']':
        source += char
        break
      default:
        source += char.replace(/[.+^$()|\\]/g, '\\$&')
    }
  }
  return new RegExp(`^${source}$`)
}

export const matchesGlob = (glob: string, path: string): boolean => {
  const normalizedPath = path.replaceAll('\\', '/')
  const regex = globToRegExp(glob.replaceAll('\\', '/'))
  if (regex.test(normalizedPath)) {
    return true
  }
  // Patterns without a directory component match the basename, like VS Code.
  if (!glob.includes('/')) {
    const base = normalizedPath.slice(normalizedPath.lastIndexOf('/') + 1)
    return regex.test(base)
  }
  return false
}
