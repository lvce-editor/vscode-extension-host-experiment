// Node services of the compat worker, which has no file system access of its own.
// They run in a separate utility process, so that the host process contains only
// VS Code's code and the launcher.
import { cp, mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import type { Stats } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { readExtensions, type InstalledExtension } from './Extensions.ts'
import { findFiles } from './FileSearch.ts'

// VS Code's FileType.
const FileType = { Directory: 2, File: 1, SymbolicLink: 64, Unknown: 0 } as const

const errorNames: Record<string, string> = {
  EACCES: 'NoPermissions',
  EEXIST: 'EntryExists',
  EISDIR: 'EntryIsADirectory',
  ENOENT: 'EntryNotFound',
  ENOTDIR: 'EntryNotADirectory',
  EPERM: 'NoPermissions',
}

// Errors as data: the rpc keeps only the message, but the host needs the kind of error.
export type FileResult<T> =
  { readonly value: T } | { readonly error: { readonly name: string; readonly message: string } }

const toResult =
  <Args extends any[], T>(fn: (...args: Args) => Promise<T>) =>
  async (...args: Args): Promise<FileResult<T>> => {
    try {
      return { value: await fn(...args) }
    } catch (error) {
      return { error: { message: error.message, name: errorNames[error.code] || 'Unknown' } }
    }
  }

const getType = (stats: Pick<Stats, 'isDirectory' | 'isFile'>): number => {
  if (stats.isDirectory()) {
    return FileType.Directory
  }
  return stats.isFile() ? FileType.File : FileType.Unknown
}

const statFile = async (path: string) => {
  const stats = await stat(path)
  return { ctime: stats.birthtimeMs, mtime: stats.mtimeMs, size: stats.size, type: getType(stats) }
}

const readDirectory = async (path: string): Promise<[string, number][]> => {
  const entries = await readdir(path, { withFileTypes: true })
  return Promise.all(
    entries.map(async (entry): Promise<[string, number]> => {
      if (entry.isSymbolicLink()) {
        const target = await stat(join(path, entry.name)).then(getType, () => FileType.Unknown)
        return [entry.name, FileType.SymbolicLink | target]
      }
      return [entry.name, getType(entry)]
    }),
  )
}

export interface ServicesInfo {
  readonly extensions: readonly InstalledExtension[]
  readonly storagePath: string
  readonly pid: number
}

const getStoragePath = (): string => {
  const dataHome = process.env.XDG_DATA_HOME || join(homedir(), '.local/share')
  return join(dataHome, 'lvce-vscode-host')
}

const getStateFile = (scope: string, extensionId: string): string => {
  return join(getStoragePath(), 'state', scope, `${encodeURIComponent(extensionId.toLowerCase())}.json`)
}

const writeFileWithParents = async (path: string, content: string | Uint8Array): Promise<void> => {
  await mkdir(dirname(path), { recursive: true })
  await writeFile(path, content)
}

export const createServices = (extensionsPath: string) => ({
  'Services.copy': toResult((from: string, to: string, overwrite: boolean) =>
    cp(from, to, { errorOnExist: !overwrite, force: overwrite, recursive: true }),
  ),
  'Services.delete': toResult((path: string, recursive: boolean) => rm(path, { recursive })),
  'Services.findFiles': findFiles,
  async 'Services.getState'(scope: string, extensionId: string): Promise<string | undefined> {
    return readFile(getStateFile(scope, extensionId), 'utf8').catch(() => undefined)
  },
  async 'Services.initialize'(): Promise<ServicesInfo> {
    const storagePath = getStoragePath()
    await mkdir(storagePath, { recursive: true })
    return { extensions: await readExtensions(extensionsPath), pid: process.pid, storagePath }
  },
  'Services.mkdir': toResult(async (path: string) => {
    await mkdir(path, { recursive: true })
  }),
  'Services.readDirectory': toResult(readDirectory),
  'Services.readFile': toResult(async (path: string) => new Uint8Array(await readFile(path))),
  'Services.rename': toResult(rename),
  'Services.setState': (scope: string, extensionId: string, value: string) =>
    writeFileWithParents(getStateFile(scope, extensionId), value),
  'Services.stat': toResult(statFile),
  'Services.writeFile': toResult(writeFile as (path: string, content: Uint8Array) => Promise<void>),
  // What the host called and what is missing, for tests and for choosing what to build next.
  'Services.writeReport': (report: unknown) =>
    writeFileWithParents(join(getStoragePath(), 'report.json'), `${JSON.stringify(report, null, 2)}\n`),
})
