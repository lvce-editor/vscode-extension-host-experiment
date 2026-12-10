// Minimal zip extraction for .vsix files (stored and deflated entries).
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join, normalize, sep } from 'node:path'
import { inflateRawSync } from 'node:zlib'

interface ZipEntry {
  readonly name: string
  readonly data: Uint8Array
}

const findEndOfCentralDirectory = (buffer: Buffer): number => {
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 65_557); i--) {
    if (buffer.readUInt32LE(i) === 0x06_05_4b_50) {
      return i
    }
  }
  throw new Error('Invalid zip: end of central directory not found')
}

export const readZip = (buffer: Buffer): ZipEntry[] => {
  const end = findEndOfCentralDirectory(buffer)
  const count = buffer.readUInt16LE(end + 10)
  let offset = buffer.readUInt32LE(end + 16)
  const entries: ZipEntry[] = []
  for (let i = 0; i < count; i++) {
    if (buffer.readUInt32LE(offset) !== 0x02_01_4b_50) {
      throw new Error('Invalid zip: bad central directory entry')
    }
    const method = buffer.readUInt16LE(offset + 10)
    const compressedSize = buffer.readUInt32LE(offset + 20)
    const nameLength = buffer.readUInt16LE(offset + 28)
    const extraLength = buffer.readUInt16LE(offset + 30)
    const commentLength = buffer.readUInt16LE(offset + 32)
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
    entries.push({ data, name })
  }
  return entries
}

// Extracts entries below `prefix` (for example "extension/") into `to`.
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
    count++
  }
  return count
}
