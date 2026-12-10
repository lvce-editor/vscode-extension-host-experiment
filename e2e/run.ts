// Runs the Electron e2e tests against the patched app created by
// `npm run prepare-app`. Usage: node e2e/run.ts [filter]
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { root } from '../scripts/Config.ts'
import type { E2eTest } from './E2eTest.ts'
import { launch } from './Launch.ts'

const filter = process.argv[2] || ''
const srcDir = join(root, 'e2e', 'src')
const artifactsDir = join(root, '.tmp', 'e2e-artifacts')
const testTimeout = 180_000

const withTimeout = async <T>(promise: Promise<T>, timeout: number, message: string): Promise<T> => {
  let timer: NodeJS.Timeout | undefined
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(message)), timeout)
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}

const fileNames = (await readdir(srcDir))
  .filter((fileName) => fileName.endsWith('.ts') && fileName.includes(filter))
  .sort()
await rm(artifactsDir, { force: true, recursive: true })
let failed = 0
for (const fileName of fileNames) {
  const { test } = (await import(pathToFileURL(join(srcDir, fileName)).href)) as { test: E2eTest }
  const start = performance.now()
  const launched = await launch(test.launch)
  try {
    await withTimeout(test.run({ launched, page: launched.page }), testTimeout, `Test timed out after ${testTimeout}ms`)
    console.info(`✓ ${test.name} (${Math.round(performance.now() - start)}ms)`)
  } catch (error) {
    failed++
    console.error(`✗ ${test.name}\n${error?.stack || error}`)
    const prefix = join(artifactsDir, fileName.replace(/\.ts$/, ''))
    await mkdir(artifactsDir, { recursive: true })
    try {
      await launched.page.screenshot({ path: `${prefix}.png` })
      await writeFile(`${prefix}.html`, await launched.page.content())
      await writeFile(`${prefix}.log`, launched.logs.join('\n'))
    } catch (artifactError) {
      console.error(`failed to save artifacts: ${artifactError}`)
    }
  } finally {
    await launched[Symbol.asyncDispose]()
  }
}
console.info(`${fileNames.length - failed}/${fileNames.length} passed`)
if (fileNames.length === 0) {
  console.error(`No e2e tests match "${filter}"`)
  process.exitCode = 1
} else if (failed > 0) {
  process.exitCode = 1
}
