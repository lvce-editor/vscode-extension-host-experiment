// Which provider serves a document, and how specific it is. Same scoring as
// VS Code's languageSelector.ts.
import { matchesGlob } from '../../../src/host/Glob.ts'

export interface DocumentFilter {
  readonly language?: string
  readonly scheme?: string
  readonly pattern?: string | { readonly base: string; readonly pattern: string }
  readonly notebookType?: string
}

export interface SelectorDocument {
  readonly languageId: string
  readonly components: { readonly scheme: string; readonly path?: string }
}

const scoreValue = (expected: string | undefined, actual: string): number | undefined => {
  if (!expected) {
    return 0
  }
  if (expected === actual) {
    return 10
  }
  return expected === '*' ? 5 : undefined
}

const scorePattern = (pattern: DocumentFilter['pattern'], path: string): number | undefined => {
  if (!pattern) {
    return 0
  }
  if (typeof pattern === 'string') {
    return pattern === path || matchesGlob(pattern, path) ? 10 : undefined
  }
  const base = pattern.base.replace(/\/$/, '')
  return path.startsWith(`${base}/`) && matchesGlob(pattern.pattern, path.slice(base.length + 1)) ? 10 : undefined
}

const scoreFilter = (filter: DocumentFilter, { components, languageId }: SelectorDocument): number => {
  if (filter.notebookType) {
    return 0
  }
  const scores = [
    scoreValue(filter.scheme, components.scheme),
    scoreValue(filter.language, languageId),
    scorePattern(filter.pattern, components.path ?? ''),
  ]
  return scores.includes(undefined) ? 0 : Math.max(...(scores as number[]))
}

export const scoreSelector = (selector: readonly DocumentFilter[], document: SelectorDocument): number => {
  return Math.max(0, ...selector.map((filter) => scoreFilter(filter, document)))
}
