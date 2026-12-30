import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { basename, dirname } from 'node:path'

const sha256 = (data: Uint8Array): string => createHash('sha256').update(data).digest('hex')

// Downloads a file once and verifies its sha256 checksum.
export const download = async (url: string, to: string, expectedSha256: string): Promise<string> => {
  if (existsSync(to)) {
    const actual = sha256(await readFile(to))
    if (actual === expectedSha256) {
      console.info(`[download] cached, sha256 verified: ${basename(to)}`)
      return to
    }
    console.warn(`[download] cached file has the wrong sha256, downloading again: ${basename(to)}`)
  }
  await mkdir(dirname(to), { recursive: true })
  console.info(`[download] ${url}`)
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`Failed to download ${url}: ${response.status} ${response.statusText}`)
  }
  const data = new Uint8Array(await response.arrayBuffer())
  const actual = sha256(data)
  if (actual !== expectedSha256) {
    throw new Error(`Checksum mismatch for ${url}: expected ${expectedSha256}, got ${actual}`)
  }
  await writeFile(`${to}.partial`, data)
  await rename(`${to}.partial`, to)
  return to
}
