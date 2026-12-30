// Reads the manifests of the installed VS Code extensions.
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'

export interface InstalledExtension {
  readonly path: string
  readonly manifest: Record<string, any>
}

const nlsPattern = /^%([^%]+)%$/

const readJson = async (path: string): Promise<any> => {
  return JSON.parse(await readFile(path, 'utf8'))
}

// package.json strings like "%html.format.enable.desc%" refer to package.nls.json.
export const localizeManifest = (value: any, messages: Record<string, any>): any => {
  if (typeof value === 'string') {
    const key = nlsPattern.exec(value)?.[1]
    const message = key === undefined ? undefined : messages[key]
    return (typeof message === 'object' ? message?.message : message) ?? value
  }
  if (Array.isArray(value)) {
    return value.map((item) => localizeManifest(item, messages))
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, localizeManifest(item, messages)]))
  }
  return value
}

export const readExtensions = async (extensionsPath: string): Promise<InstalledExtension[]> => {
  const entries = await readdir(extensionsPath, { withFileTypes: true })
  const directories = entries.filter((entry) => entry.isDirectory()).map((entry) => join(extensionsPath, entry.name))
  return Promise.all(
    directories.sort().map(async (path) => {
      const manifest = await readJson(join(path, 'package.json'))
      // Optional: extensions without translations have no package.nls.json.
      const messages = await readJson(join(path, 'package.nls.json')).catch(() => ({}))
      return { manifest: localizeManifest(manifest, messages), path }
    }),
  )
}
