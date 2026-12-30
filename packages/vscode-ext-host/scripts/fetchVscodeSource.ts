// Fetches the pinned VS Code commit into .tmp/vscode-source. Only the parts that
// the bundles need are checked out, and they are never committed.
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { paths, vscode } from '../../../scripts/Config.ts'

const git = (...args: readonly string[]): string => {
  return execFileSync('git', ['-c', 'advice.detachedHead=false', ...args], {
    cwd: paths.vscodeSource,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  }).trim()
}

const sparsePatterns = ['/src/vs/', '/src/typings/', '/src/tsconfig*.json', '/LICENSE.txt', '/package.json']

const isComplete = (): boolean => {
  if (!existsSync(join(paths.vscodeSource, '.git')) || !existsSync(join(paths.vscodeSource, 'LICENSE.txt'))) {
    return false
  }
  // Unmodified sources of exactly the pinned commit.
  return git('rev-parse', 'HEAD') === vscode.commit && git('status', '--porcelain') === ''
}

export const fetchVscodeSource = async (): Promise<void> => {
  if (isComplete()) {
    return
  }
  console.info(`[vscode-source] fetching ${vscode.repository} ${vscode.commit}`)
  await rm(paths.vscodeSource, { force: true, recursive: true })
  await mkdir(paths.vscodeSource, { recursive: true })
  git('init', '--quiet')
  git('remote', 'add', 'origin', vscode.repository)
  git('config', 'core.sparseCheckout', 'true')
  await writeFile(join(paths.vscodeSource, '.git/info/sparse-checkout'), `${sparsePatterns.join('\n')}\n`)
  git('fetch', '--quiet', '--depth=1', '--filter=blob:none', 'origin', vscode.commit)
  git('checkout', '--quiet', 'FETCH_HEAD')
  if (!isComplete()) {
    throw new Error(`Failed to check out VS Code ${vscode.commit}`)
  }
}
