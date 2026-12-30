// JSON with comments and trailing commas, which VS Code allows in the snippet and
// theme files of extensions.
export const parseJsonWithComments = (text: string): any => {
  const withoutComments = text
    .replace(/^\uFEFF/, '')
    .replaceAll(/("(?:\\.|[^"\\])*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (_match, string) => string ?? '')
  const withoutTrailingCommas = withoutComments.replaceAll(
    /("(?:\\.|[^"\\])*")|,(?=\s*[}\]])/g,
    (_match, string) => string ?? '',
  )
  // Some extensions have line breaks and tabs inside of strings, which VS Code accepts too.
  const escaped = withoutTrailingCommas.replaceAll(/"(?:\\.|[^"\\])*"/g, (string) =>
    string.replaceAll('\n', '\\n').replaceAll('\r', '\\r').replaceAll('\t', '\\t'),
  )
  return JSON.parse(escaped)
}
