// Helpers for the tests of VS Code's own extension host (e2e/vscode-host).
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, type Page } from 'playwright/test'
import { lvceCompetingExtensions } from '../scripts/Config.ts'
import type { LaunchedApp, LaunchOptions } from './Launch.ts'

// Lvce Editor's own language features are off, so results come from VS Code extensions.
export const createLaunchOptions = (
  files: Readonly<Record<string, string>>,
  options: Partial<LaunchOptions> = {},
): LaunchOptions => ({
  disabledExtensions: lvceCompetingExtensions,
  files,
  ...options,
  settings: { 'editor.diagnostics': true, ...options.settings },
})

export interface HostReport {
  readonly activated: readonly string[]
  readonly calls: Readonly<Record<'accepted' | 'implemented' | 'unimplemented', Readonly<Record<string, number>>>>
  readonly documents: readonly { readonly languageId: string; readonly uri: string; readonly version: number }[]
  readonly errors: readonly string[]
  readonly extensions: readonly string[]
  readonly providers: number
  readonly worker: string
}

export const getReportPath = ({ profile }: Pick<LaunchedApp, 'profile'>): string => {
  return join(profile, 'data/lvce-vscode-host/report.json')
}

// Written by the compat worker; see Session.getReport.
export const readReport = async (launched: Pick<LaunchedApp, 'profile'>): Promise<HostReport | undefined> => {
  try {
    return JSON.parse(await readFile(getReportPath(launched), 'utf8'))
  } catch {
    return undefined
  }
}

export const getDiagnostics = (page: Page, severity: 'Error' | 'Warning') => {
  return page.locator(`.Diagnostic.Diagnostic${severity}`)
}

export const expectDiagnostics = async (page: Page, severity: 'Error' | 'Warning', count = 1): Promise<void> => {
  await expect(getDiagnostics(page, severity)).toHaveCount(count, { timeout: 60_000 })
}
