// Runs the Electron e2e tests against the patched app created by
// `npm run prepare-app`. Usage: node e2e/run.ts [filter] [--host=shim|vscode]
// --host=vscode runs e2e/vscode-host against the app with VS Code's own extension
// host (`npm run prepare-app:vscode-host`). It also keeps the log, a screenshot and
// the compat worker's report of passing tests.
// --extension=<id> runs the suite e2e/extensions/<id>.ts against the app of that VS Code
// extension (scripts/prepareExtensionApp.ts). It must run without network: e2e/offline.sh.
// With E2E_RECORD_VIDEO=1, each test is recorded to .tmp/e2e-videos together
// with results.json and index.html (passing and failing tests alike).
import { access, copyFile, mkdir, readdir, rm, writeFile } from 'node:fs/promises'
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
  return Promise.all(
    fileNames.map(async (fileName) => {
      const { test } = (await import(pathToFileURL(join(srcDir, fileName)).href)) as { test: E2eTest }
      return { baseName: fileName.replace(/\.ts$/, ''), test }
    }),
  )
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
let failed = 0
const results: E2eResult[] = []
for (const { baseName, test } of tests) {
  const videoFile = recordVideo ? `${baseName}.webm` : undefined
  const start = performance.now()
  const videoOptions = videoFile ? { path: join(videosDir, videoFile) } : undefined
  const launched = await launch({ appPath, ...test.launch }, videoOptions)
  let error: string | undefined
  try {
    await withTimeout(test.run({ launched, page: launched.page }), testTimeout, `Test timed out after ${testTimeout}ms`)
    console.info(`✓ ${test.name} (${Math.round(performance.now() - start)}ms)`)
    if (isVscodeHost) {
      await saveArtifacts(launched, baseName)
    }
  } catch (caught) {
    failed++
    error = String(caught?.stack || caught)
    console.error(`✗ ${test.name}\n${error}`)
    await saveArtifacts(launched, baseName)
  } finally {
    await launched[Symbol.asyncDispose]()
  }
  const durationMs = performance.now() - start
  const video = videoFile && (await fileExists(join(videosDir, videoFile))) ? videoFile : undefined
  if (videoFile && !video) {
    console.error(`no recording was saved for ${test.name}`)
  }
  results.push({ name: test.name, status: error ? 'failed' : 'passed', durationMs, error, video })
}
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
