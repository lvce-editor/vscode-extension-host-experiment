// Downloads the pinned Lvce Editor .deb to .tmp/cache.
import { join } from 'node:path'
import { getLvceDownloadUrl, lvce, paths } from './Config.ts'
import { download } from './Download.ts'

export const downloadLvce = async (): Promise<string> => {
  const path = join(paths.cache, lvce.assetName)
  await download(getLvceDownloadUrl(), path, lvce.sha256)
  return path
}

if (import.meta.main) {
  console.info(`[download] ${await downloadLvce()}`)
}
