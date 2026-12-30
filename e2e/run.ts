// Runs the Electron e2e tests against the patched app created by
// `npm run prepare-app`. Usage: node e2e/run.ts [filter] [--host=shim|vscode]
// --host=vscode runs e2e/vscode-host against the app with VS Code's own extension
// host (`npm run prepare-app:vscode-host`). It also keeps the log, a screenshot and
// the compat worker's report of passing tests.
// --extension=<id> runs the suite e2e/extensions/<id>.ts against the app of that VS Code
// extension (scripts/prepareExtensionApp.ts). It must run without network: e2e/offline.sh.
// With E2E_RECORD_VIDEO=1, each test is recorded to .tmp/e2e-videos together
// with results.json and index.html (passing and failing tests alike).
import { access, copyFile, mkdir, readdir, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseHostKind, paths, root } from '../scripts/Config.ts'
import { loadSuite } from '../scripts/extensionSuites.ts'
import { getExtensionAppPath } from '../scripts/prepareExtensionApp.ts'
import type { E2eTest } from './E2eTest.ts'
import { createExtensionTests, getScreenshotName } from './ExtensionCases.ts'
import { launch, type LaunchedApp } from './Launch.ts'
import { assertOffline } from './Offline.ts'
import { type E2eResult, renderIndex } from './VideoReport.ts'
import { getReportPath } from './VscodeHost.ts'

const args = process.argv.slice(2)
const host = parseHostKind(args)
const filter = args.find((arg) => !arg.startsWith('--')) || ''
const extensionId = args.find((arg) => arg.startsWith('--extension='))?.slice('--extension='.length)
const isVscodeHost = host === 'vscode' || extensionId !== undefined
const suffix = extensionId ? `-extensions/${extensionId}` : isVscodeHost ? '-vscode-host' : ''
const appPath = extensionId ? getExtensionAppPath(extensionId) : isVscodeHost ? paths.vscodeHostApp : paths.app
const srcDir = join(root, 'e2e', isVscodeHost ? 'vscode-host' : 'src')
const artifactsDir = join(root, '.tmp', `e2e-artifacts${suffix}`)
const videosDir = join(root, '.tmp', `e2e-videos${suffix}`)
const recordVideo = process.env.E2E_RECORD_VIDEO === '1'
const testTimeout = 180_000

const fileExists = async (path: string): Promise<boolean> => {
  try {
    await access(path)
    return true
  } catch {
    return false
  }
}

const saveArtifacts = async (launched: LaunchedApp, baseName: string): Promise<void> => {
  const prefix = join(artifactsDir, baseName)
  await mkdir(artifactsDir, { recursive: true })
  try {
    await writeFile(`${prefix}.log`, launched.logs.join('\n'))
    if (isVscodeHost && (await fileExists(getReportPath(launched)))) {
      await copyFile(getReportPath(launched), `${prefix}.report.json`)
    }
    await launched.page.screenshot({ path: `${prefix}.png` })
    await writeFile(`${prefix}.html`, await launched.page.content())
  } catch (artifactError) {
    console.error(`failed to save artifacts: ${artifactError}`)
  }
}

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

interface NamedTest {
  readonly baseName: string
  readonly test: E2eTest
}

const loadTests = async (): Promise<readonly NamedTest[]> => {
  if (extensionId) {
    assertOffline()
    return createExtensionTests(await loadSuite(extensionId))
      .map((test, index) => ({ baseName: getScreenshotName(index, test.name), test }))
      .filter(({ baseName, test }) => baseName.includes(filter) || test.name.includes(filter))
  }
  const fileNames = (await readdir(srcDir))
    .filter((fileName) => fileName.endsWith('.ts') && fileName.includes(filter))
    .sort()
  const loaded = await Promise.all(
    fileNames.map(async (fileName) => {
      const { skip, test } = (await import(pathToFileURL(join(srcDir, fileName)).href)) as {
        skip?: number
        test: E2eTest
      }
      return { baseName: fileName.replace(/\.ts$/, ''), skip, test }
    }),
  )
  // `export const skip = 1` keeps a test that needs a dependency release, without running it.
  for (const { skip, test } of loaded.filter((entry) => entry.skip)) {
    console.info(`- skipped ${test.name} (export const skip)`)
  }
  return loaded.filter((entry) => !entry.skip).map(({ baseName, test }) => ({ baseName, test }))
}

// --shard=1/3 runs every third test, starting with the first one.
const [shard, shards] = (args.find((arg) => arg.startsWith('--shard='))?.slice('--shard='.length) ?? '1/1')
  .split('/')
  .map(Number)
const tests = (await loadTests()).filter((_test, index) => index % shards === shard - 1)
if (shards === 1) {
  await rm(artifactsDir, { force: true, recursive: true })
}
if (recordVideo) {
  await rm(videosDir, { force: true, recursive: true })
  await mkdir(videosDir, { recursive: true })
}

const runTest = async ({ baseName, test }: NamedTest): Promise<E2eResult> => {
  const videoFile = recordVideo ? `${baseName}.webm` : undefined
  const start = performance.now()
  const videoOptions = videoFile ? { path: join(videosDir, videoFile) } : undefined
  const launched = await launch({ appPath, ...test.launch }, videoOptions)
  let error: string | undefined
  try {
    await withTimeout(test.run({ launched, page: launched.page }), testTimeout, `Test timed out after ${testTimeout}ms`)
    if (isVscodeHost) {
      await saveArtifacts(launched, baseName)
    }
  } catch (caught) {
    error = String(caught?.stack || caught)
    await saveArtifacts(launched, baseName)
  } finally {
    await launched[Symbol.asyncDispose]()
  }
  const durationMs = performance.now() - start
  const video = videoFile && (await fileExists(join(videosDir, videoFile))) ? videoFile : undefined
  if (videoFile && !video) {
    console.error(`no recording was saved for ${test.name}`)
  }
  return { name: test.name, status: error ? 'failed' : 'passed', durationMs, error, video }
}

// Lvce Editor has rare races, for example it can lose a key or a click. With several hundred tests,
// one of them fails in most runs, so a test of an extension gets a second try in a new app. This
// is never silent: the first failure is logged, in the results, and a warning in GitHub Actions.
const runTestWithRetry = async (namedTest: NamedTest): Promise<E2eResult> => {
  const result = await runTest(namedTest)
  if (!extensionId || !result.error) {
    return result
  }
  const { baseName, test } = namedTest
  console.error(`↻ ${test.name}: failed, trying again\n${result.error}`)
  for (const directory of [artifactsDir, videosDir]) {
    const fileNames = (await fileExists(directory)) ? await readdir(directory) : []
    for (const fileName of fileNames.filter((name) => name.startsWith(`${baseName}.`))) {
      await rename(join(directory, fileName), join(directory, `first-try-${fileName}`))
    }
  }
  const second = await runTest(namedTest)
  if (process.env.GITHUB_ACTIONS && !second.error) {
    console.info(`::warning title=Passed only on the second try::${extensionId}: ${test.name}`)
  }
  return { ...second, firstError: result.error }
}

const results: E2eResult[] = []
for (const namedTest of tests) {
  const result = await runTestWithRetry(namedTest)
  results.push(result)
  if (result.error) {
    console.error(`✗ ${result.name}\n${result.error}`)
  } else {
    const note = result.firstError ? ', second try' : ''
    console.info(`✓ ${result.name} (${Math.round(result.durationMs)}ms${note})`)
  }
}
const failed = results.filter((result) => result.status === 'failed').length
if (recordVideo && results.length > 0) {
  await writeFile(join(videosDir, 'results.json'), JSON.stringify(results, null, 2) + '\n')
  await writeFile(join(videosDir, 'index.html'), renderIndex(results))
}
console.info(`${tests.length - failed}/${tests.length} passed`)
if (tests.length === 0) {
  console.error(`No e2e tests match "${filter}"`)
  process.exitCode = 1
} else if (failed > 0) {
  process.exitCode = 1
}
