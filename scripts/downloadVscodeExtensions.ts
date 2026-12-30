// Downloads the pinned VS Code extensions from Open VSX and unpacks them into
// .tmp/vscode-extensions/<id>.
import { readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { getOpenVsxUrl, paths, type PinnedExtension, vscodeExtensions } from './Config.ts'
import { download } from './Download.ts'
import { extractZip } from './Zip.ts'

export const downloadVscodeExtensions = async (
  extensions: readonly PinnedExtension[] = vscodeExtensions,
  directory: string = paths.vscodeExtensions,
): Promise<void> => {
  for (const extension of extensions) {
    const platform = extension.targetPlatform ? `@${extension.targetPlatform}` : ''
    const vsixPath = join(paths.cache, `${extension.id}-${extension.version}${platform}.vsix`)
    await download(getOpenVsxUrl(extension), vsixPath, extension.sha256)
    const target = join(directory, extension.id)
    await rm(target, { force: true, recursive: true })
    const count = await extractZip(await readFile(vsixPath), target, 'extension/')
    console.info(`[download-extensions] ${extension.id}@${extension.version}: ${count} files`)
  }
}

if (import.meta.main) {
  await downloadVscodeExtensions()
}
