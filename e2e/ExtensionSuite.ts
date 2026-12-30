// The e2e tests of one VS Code extension (e2e/extensions/<id>.ts). The cases are data:
// e2e/ExtensionCases.ts runs them in Lvce Editor, and e2e/probe/probe.ts runs them
// against the same extension host without a UI, which is much faster while writing them.
import type { PinnedExtension } from '../scripts/Config.ts'

interface BaseCase {
  readonly name: string
  // The file that is opened. "‸" marks the cursor, «…» a selection.
  readonly file: string
  readonly text: string
  // More files of the workspace, relative path -> content.
  readonly files?: Readonly<Record<string, string>>
  readonly settings?: Readonly<Record<string, unknown>>
}

export interface CompletionCase extends BaseCase {
  readonly kind: 'completion'
  readonly label: string
  // The text of the file after the item was accepted.
  readonly result?: string
}

export interface HoverCase extends BaseCase {
  readonly kind: 'hover'
  readonly message: string
}

export interface DiagnosticCase extends BaseCase {
  readonly kind: 'diagnostic'
  readonly message: string
}

// No problem is reported in the file, after one was reported in a file with a mistake.
export interface CleanCase extends BaseCase {
  readonly kind: 'clean'
  // Typed at the cursor. The problem it causes must appear and disappear again.
  readonly mistake: string
}

export interface FormatCase extends BaseCase {
  readonly kind: 'format'
  readonly result: string
}

export interface CommandCase extends BaseCase {
  readonly kind: 'command'
  // As shown in the command palette.
  readonly command: string
  // For the quick picks and input boxes that the command shows.
  readonly answers?: readonly string[]
  readonly result?: string
  // A notification that the command shows.
  readonly notification?: string
}

export interface DefinitionCase extends BaseCase {
  readonly kind: 'definition'
  // The file (default: the same) and the line of the definition.
  readonly targetFile?: string
  readonly targetLine: string
}

export interface ReferencesCase extends BaseCase {
  readonly kind: 'references'
  readonly count: number
}

export interface RenameCase extends BaseCase {
  readonly kind: 'rename'
  readonly newName: string
  readonly result: string
}

export interface CodeActionCase extends BaseCase {
  readonly kind: 'code-action'
  readonly action: string
  readonly result: string
}

export interface StatusBarCase extends BaseCase {
  readonly kind: 'status-bar'
  readonly item: string
}

export interface ColorThemeCase {
  readonly kind: 'color-theme'
  readonly name: string
  readonly theme: string
  // CSS selector -> CSS property -> computed value.
  readonly colors: Readonly<Record<string, Readonly<Record<string, string>>>>
  // Shown in the editor, for token colors.
  readonly file?: string
  readonly text?: string
}

export interface IconThemeCase {
  readonly kind: 'icon-theme'
  readonly name: string
  readonly theme: string
  // Path in the workspace -> end of the url of its icon in the explorer.
  readonly icons: Readonly<Record<string, string>>
  readonly expanded?: string
}

export type TextCase =
  | CleanCase
  | CodeActionCase
  | CommandCase
  | CompletionCase
  | DefinitionCase
  | DiagnosticCase
  | FormatCase
  | HoverCase
  | ReferencesCase
  | RenameCase
  | StatusBarCase

export type ExtensionCase = ColorThemeCase | IconThemeCase | TextCase

export interface ExtensionSuite extends PinnedExtension {
  // Extensions that this one needs.
  readonly dependencies?: readonly PinnedExtension[]
  // Packages of this repository's node_modules that the workspaces have installed.
  readonly packages?: readonly string[]
  readonly files?: Readonly<Record<string, string>>
  readonly settings?: Readonly<Record<string, unknown>>
  readonly tests: readonly ExtensionCase[]
}

type Extra<T extends TextCase> = Omit<Partial<T>, 'file' | 'kind' | 'name' | 'text'>

export const completes = (
  file: string,
  text: string,
  label: string,
  extra: Extra<CompletionCase> & { readonly name?: string } = {},
): CompletionCase => ({ file, kind: 'completion', label, name: `completes ${label} in ${file}`, text, ...extra })

// A snippet, chosen from the completions after typing its prefix.
export const expands = (file: string, prefix: string, result: string): CompletionCase =>
  completes(file, `${prefix}‸`, prefix, { name: `expands the snippet ${prefix} in ${file}`, result })

export const hovers = (
  file: string,
  text: string,
  message: string,
  extra: Extra<HoverCase> & { readonly name?: string } = {},
): HoverCase => ({ file, kind: 'hover', message, name: `explains ${message} in ${file}`, text, ...extra })

export const reports = (
  file: string,
  text: string,
  message: string,
  extra: Extra<DiagnosticCase> & { readonly name?: string } = {},
): DiagnosticCase => ({ file, kind: 'diagnostic', message, name: `reports ${message}`, text, ...extra })

export const accepts = (
  name: string,
  file: string,
  text: string,
  mistake: string,
  extra: Extra<CleanCase> = {},
): CleanCase => ({ file, kind: 'clean', mistake, name, text, ...extra })

export const formats = (
  name: string,
  file: string,
  text: string,
  result: string,
  extra: Extra<FormatCase> = {},
): FormatCase => ({ file, kind: 'format', name, result, text, ...extra })

export const runs = (
  name: string,
  command: string,
  file: string,
  text: string,
  result: string | undefined,
  extra: Extra<CommandCase> = {},
): CommandCase => ({ command, file, kind: 'command', name, result, text, ...extra })

export const defines = (
  name: string,
  file: string,
  text: string,
  targetLine: string,
  extra: Extra<DefinitionCase> = {},
): DefinitionCase => ({ file, kind: 'definition', name, targetLine, text, ...extra })

export const refers = (
  name: string,
  file: string,
  text: string,
  count: number,
  extra: Extra<ReferencesCase> = {},
): ReferencesCase => ({ count, file, kind: 'references', name, text, ...extra })

export const renames = (
  name: string,
  file: string,
  text: string,
  newName: string,
  result: string,
  extra: Extra<RenameCase> = {},
): RenameCase => ({ file, kind: 'rename', name, newName, result, text, ...extra })

export const fixes = (
  action: string,
  file: string,
  text: string,
  result: string,
  extra: Extra<CodeActionCase> & { readonly name?: string } = {},
): CodeActionCase => ({ action, file, kind: 'code-action', name: `offers "${action}"`, result, text, ...extra })

export const shows = (
  name: string,
  file: string,
  text: string,
  item: string,
  extra: Extra<StatusBarCase> = {},
): StatusBarCase => ({ file, item, kind: 'status-bar', name, text, ...extra })

export const colors = (
  name: string,
  theme: string,
  expected: ColorThemeCase['colors'],
  extra: Pick<ColorThemeCase, 'file' | 'text'> = {},
): ColorThemeCase => ({ colors: expected, kind: 'color-theme', name, theme, ...extra })

export const icons = (
  name: string,
  theme: string,
  expected: IconThemeCase['icons'],
  extra: Pick<IconThemeCase, 'expanded'> = {},
): IconThemeCase => ({ icons: expected, kind: 'icon-theme', name, theme, ...extra })

export interface MarkedText {
  readonly text: string
  readonly startOffset: number
  readonly endOffset: number
}

// Removes the marks of the cursor or the selection.
export const parseMarkedText = (marked: string): MarkedText => {
  const text = marked.replaceAll(/[‸«»]/g, '')
  const cursor = marked.indexOf('‸')
  if (cursor !== -1) {
    return { endOffset: cursor, startOffset: cursor, text }
  }
  const start = marked.indexOf('«')
  if (start !== -1) {
    return { endOffset: marked.indexOf('»') - 1, startOffset: start, text }
  }
  return { endOffset: 0, startOffset: 0, text }
}
