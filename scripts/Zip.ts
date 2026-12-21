// Minimal zip extraction for .vsix files (stored and deflated entries).
import { chmod, mkdir, writeFile } from 'node:fs/promises'
import { dirname, join, normalize, sep } from 'node:path'
import { inflateRawSync } from 'node:zlib'

interface ZipEntry {
  readonly name: string
  readonly data: Uint8Array
  // Unix permission bits, when the archive was created on Unix.
  readonly mode: number | undefined
}

// "Version made by" host system 3 is Unix; its external attributes hold the file mode.
const unixHostSystem = 3

const findEndOfCentralDirectory = (buffer: Buffer): number => {
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 65_557); i--) {
    if (buffer.readUInt32LE(i) === 0x06_05_4b_50) {
      return i
    }
  }
  throw new Error('Invalid zip: end of central directory not found')
}

// Inflates one entry at a time: the Codex extension is 1.3 GB unpacked.
export function* readZip(buffer: Buffer): Generator<ZipEntry> {
  const end = findEndOfCentralDirectory(buffer)
  const count = buffer.readUInt16LE(end + 10)
  let offset = buffer.readUInt32LE(end + 16)
  for (let i = 0; i < count; i++) {
    if (buffer.readUInt32LE(offset) !== 0x02_01_4b_50) {
      throw new Error('Invalid zip: bad central directory entry')
    }
    const hostSystem = buffer.readUInt16LE(offset + 4) >> 8
    const method = buffer.readUInt16LE(offset + 10)
    const compressedSize = buffer.readUInt32LE(offset + 20)
    const nameLength = buffer.readUInt16LE(offset + 28)
    const extraLength = buffer.readUInt16LE(offset + 30)
    const commentLength = buffer.readUInt16LE(offset + 32)
    const externalAttributes = buffer.readUInt32LE(offset + 38)
    const localHeaderOffset = buffer.readUInt32LE(offset + 42)
    const name = buffer.toString('utf8', offset + 46, offset + 46 + nameLength)
    offset += 46 + nameLength + extraLength + commentLength
    if (name.endsWith('/')) {
      continue
    }
    const localNameLength = buffer.readUInt16LE(localHeaderOffset + 26)
    const localExtraLength = buffer.readUInt16LE(localHeaderOffset + 28)
    const dataStart = localHeaderOffset + 30 + localNameLength + localExtraLength
    const compressed = buffer.subarray(dataStart, dataStart + compressedSize)
    let data: Uint8Array
    if (method === 0) {
      data = compressed
    } else if (method === 8) {
      data = inflateRawSync(compressed)
    } else {
      throw new Error(`Unsupported zip compression method ${method} for ${name}`)
    }
    const mode = hostSystem === unixHostSystem ? (externalAttributes >>> 16) & 0o777 : undefined
    yield { data, mode: mode || undefined, name }
  }
}

// Extracts entries below `prefix` (for example "extension/") into `to`. Like
// VS Code's extension installer, it keeps executable bits, which extensions
// with bundled binaries (Claude Code, Codex) need.
export const extractZip = async (buffer: Buffer, to: string, prefix = ''): Promise<number> => {
  let count = 0
  for (const entry of readZip(buffer)) {
    if (!entry.name.startsWith(prefix)) {
      continue
    }
    const relative = normalize(entry.name.slice(prefix.length))
    if (relative.startsWith('..') || relative.startsWith(sep)) {
      throw new Error(`Refusing to extract ${entry.name} outside of ${to}`)
    }
    const target = join(to, relative)
    await mkdir(dirname(target), { recursive: true })
    await writeFile(target, entry.data)
    if (entry.mode !== undefined && entry.mode & 0o111) {
      await chmod(target, entry.mode & 0o755)
    }
    count++
  }
  return count
}
