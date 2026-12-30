// File search for workspace.findFiles and workspaceContains activation events.
import { glob } from 'node:fs/promises'
import { join, sep } from 'node:path'

export interface FileSearchOptions {
  readonly folder: string
  readonly include: string
  readonly excludes?: readonly string[]
  readonly maxResults?: number
}

const defaultExcludes = ['**/.git', '**/node_modules']

const toPosix = (path: string): string => path.split(sep).join('/')

export const findFiles = async ({
  excludes = [],
  folder,
  include,
  maxResults = Infinity,
}: FileSearchOptions): Promise<string[]> => {
  const { matchesGlob } = await import('node:path/posix')
  const patterns = [...defaultExcludes, ...excludes].flatMap((pattern) => [pattern, `${pattern}/**`])
  const results: string[] = []
  if (maxResults <= 0) {
    return results
  }
  for await (const entry of glob(include, {
    cwd: folder,
    // Excluded directories are skipped, not only filtered from the result.
    exclude: (item) => {
      const path = toPosix(join(item.parentPath, item.name))
      const relative = path.startsWith(`${folder}/`) ? path.slice(folder.length + 1) : path
      return patterns.some((pattern) => matchesGlob(relative, pattern))
    },
    withFileTypes: true,
  })) {
    if (!entry.isFile()) {
      continue
    }
    results.push(join(entry.parentPath, entry.name))
    if (results.length >= maxResults) {
      break
    }
  }
  return results
}
