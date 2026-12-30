// The e2e suites in e2e/extensions, one per VS Code extension.
import { existsSync } from 'node:fs'
import { readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { ExtensionSuite } from '../e2e/ExtensionSuite.ts'
import { paths, type PinnedExtension } from './Config.ts'

export const getSuiteIds = async (): Promise<readonly string[]> => {
  const fileNames = await readdir(paths.suites)
  return fileNames
    .filter((fileName) => fileName.endsWith('.ts'))
    .map((fileName) => fileName.slice(0, -'.ts'.length))
    .sort((a, b) => a.localeCompare(b, 'en'))
}

export const loadSuite = async (id: string): Promise<ExtensionSuite> => {
  const path = join(paths.suites, `${id}.ts`)
  if (!existsSync(path)) {
    throw new Error(`No e2e suite for "${id}": ${path} does not exist`)
  }
  const { suite } = (await import(pathToFileURL(path).href)) as { readonly suite: ExtensionSuite }
  return suite
}

export const loadSuites = async (): Promise<readonly ExtensionSuite[]> => {
  return Promise.all((await getSuiteIds()).map(loadSuite))
}

// The extension and the ones that it needs.
export const getSuiteExtensions = (suite: ExtensionSuite): readonly PinnedExtension[] => {
  return [suite, ...(suite.dependencies ?? [])]
}

// The ids as a JSON array, for the job matrix of .github/workflows/ci.yml.
if (import.meta.main) {
  console.info(JSON.stringify(await getSuiteIds()))
}
