// Removes files from .tmp/cache that are not pinned in Config.ts any more. CI restores
// the cache of an older Config.ts, which would otherwise grow with every update.
import { existsSync } from 'node:fs'
import { readdir, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { getVsixFileName, lvce, paths, vscodeExtensions, vscodeHostExtensions } from './Config.ts'

export const getUnpinnedFiles = (fileNames: readonly string[]): readonly string[] => {
  const pinned = new Set([lvce.assetName, ...[...vscodeExtensions, ...vscodeHostExtensions].map(getVsixFileName)])
  return fileNames.filter((fileName) => !pinned.has(fileName))
}

if (import.meta.main && existsSync(paths.cache)) {
  const fileNames = await readdir(paths.cache)
  console.info(`[download] ${fileNames.length} cached files`)
  for (const fileName of getUnpinnedFiles(fileNames)) {
    await rm(join(paths.cache, fileName), { force: true, recursive: true })
    console.info(`[download] removed ${fileName}, which is not pinned any more`)
  }
}
