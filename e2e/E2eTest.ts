import type { Page } from 'playwright'
import type { LaunchedApp, LaunchOptions } from './Launch.ts'

export interface E2eTest {
  readonly name: string
  readonly launch: LaunchOptions
  readonly run: (context: { readonly page: Page; readonly launched: LaunchedApp }) => Promise<void>
}
