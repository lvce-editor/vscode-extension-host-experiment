// Removes files from .tmp/cache that are not pinned any more, neither in Config.ts nor by
// the suites in e2e/extensions. CI restores the cache of an older version, which would
// otherwise grow with every update.
import { existsSync } from 'node:fs'
import { readdir, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { getVsixFileName, lvce, paths, type PinnedExtension, vscodeExtensions, vscodeHostExtensions } from './Config.ts'
import { getSuiteExtensions, loadSuites } from './extensionSuites.ts'

export const getUnpinnedFiles = (
  fileNames: readonly string[],
  suiteExtensions: readonly PinnedExtension[] = [],
): readonly string[] => {
  const extensions = [...vscodeExtensions, ...vscodeHostExtensions, ...suiteExtensions]
  const pinned = new Set([lvce.assetName, ...extensions.map(getVsixFileName)])
  return fileNames.filter((fileName) => !pinned.has(fileName))
}

if (import.meta.main && existsSync(paths.cache)) {
  const fileNames = await readdir(paths.cache)
  console.info(`[download] ${fileNames.length} cached files`)
  const suites = await loadSuites()
  for (const fileName of getUnpinnedFiles(fileNames, suites.flatMap(getSuiteExtensions))) {
    await rm(join(paths.cache, fileName), { force: true, recursive: true })
    console.info(`[download] removed ${fileName}, which is not pinned any more`)
  }
}
