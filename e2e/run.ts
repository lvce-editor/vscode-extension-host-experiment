// Runs the Electron e2e tests against the patched app created by
// `npm run prepare-app`. Usage: node e2e/run.ts [filter] [--host=shim|vscode]
// --host=vscode runs e2e/vscode-host against the app with VS Code's own extension
// host (`npm run prepare-app:vscode-host`). It also keeps the log, a screenshot and
// the compat worker's report of passing tests.
// With E2E_RECORD_VIDEO=1, each test is recorded to .tmp/e2e-videos together
// with results.json and index.html (passing and failing tests alike).
import { access, copyFile, mkdir, readdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseHostKind, paths, root } from '../scripts/Config.ts'
import type { E2eTest } from './E2eTest.ts'
import { launch, type LaunchedApp } from './Launch.ts'
import { type E2eResult, renderIndex } from './VideoReport.ts'
import { getReportPath } from './VscodeHost.ts'

const args = process.argv.slice(2)
const host = parseHostKind(args)
const filter = args.find((arg) => !arg.startsWith('--')) || ''
const isVscodeHost = host === 'vscode'
const suffix = isVscodeHost ? '-vscode-host' : ''
const appPath = isVscodeHost ? paths.vscodeHostApp : paths.app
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

const fileNames = (await readdir(srcDir))
  .filter((fileName) => fileName.endsWith('.ts') && fileName.includes(filter))
  .sort()
await rm(artifactsDir, { force: true, recursive: true })
if (recordVideo) {
  await rm(videosDir, { force: true, recursive: true })
  await mkdir(videosDir, { recursive: true })
}
let failed = 0
const results: E2eResult[] = []
for (const fileName of fileNames) {
  const { test } = (await import(pathToFileURL(join(srcDir, fileName)).href)) as { test: E2eTest }
  const baseName = fileName.replace(/\.ts$/, '')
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
console.info(`${fileNames.length - failed}/${fileNames.length} passed`)
if (fileNames.length === 0) {
  console.error(`No e2e tests match "${filter}"`)
  process.exitCode = 1
} else if (failed > 0) {
  process.exitCode = 1
}
