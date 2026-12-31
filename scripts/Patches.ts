// Checked string replacements applied to the unpacked Lvce Editor release.
// Each patch must match exactly the expected number of times, so an upstream
// change fails the build instead of silently producing a broken app.
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join, relative } from 'node:path'

export interface Patch {
  readonly name: string
  // Directory (relative to resources/app) and file name pattern to search.
  readonly directory: string
  readonly file: RegExp
  readonly search: string
  readonly replace: string
  readonly expectedCount: number
}

export const createPatches = (applicationName: string, commit: string): Patch[] => [
  {
    directory: 'packages/main-process/dist',
    expectedCount: 1,
    file: /^mainProcessMain\.js$/,
    name: 'main process application name',
    replace: `const applicationName = '${applicationName}';`,
    search: "const applicationName = 'lvce';",
  },
  {
    directory: 'packages/shared-process/src/parts/Platform',
    expectedCount: 1,
    file: /^Platform\.js$/,
    name: 'shared process application name (sources)',
    replace: `export const applicationName = '${applicationName}'`,
    search: "export const applicationName = 'lvce'",
  },
  {
    directory: 'packages/shared-process/dist-startup',
    expectedCount: 1,
    file: /\.js$/,
    name: 'shared process application name (startup bundle)',
    replace: `var applicationName = "${applicationName}";`,
    search: 'var applicationName = "lvce";',
  },
  {
    directory: '.',
    expectedCount: 1,
    file: /^package\.json$/,
    name: 'product name',
    replace: '"productName": "Lvce Editor (VS Code Extension Host Experiment)"',
    search: '"productName": "Lvce Editor"',
  },
  {
    // Since v0.131.0, the renderer worker file of the Electron app also contains other workers and
    // runs them itself. Without its entry there, the editor worker is loaded from its own file,
    // which the next patch changes.
    directory: `static/${commit}/packages/renderer-worker/dist`,
    expectedCount: 1,
    file: /^rendererWorkerMain\.js$/,
    name: 'the editor worker is loaded from its own file',
    replace: '{path:"/unused/editorWorkerMain.js",preloadId',
    search: '{path:"/packages/editor-worker/dist/editorWorkerMain.js",preloadId',
  },
  {
    // v0.130.8 closes the menu when the editor loses the focus, which is before the click arrives.
    directory: `static/${commit}/packages/editor-worker/dist`,
    expectedCount: 1,
    file: /^editorWorkerMain\.js$/,
    name: 'quick fixes can be chosen with the mouse',
    replace:
      ': (editor.widgets || []).filter(widget => isPersistentWidget(widget.id) || widget.id === SourceAction$1)\n  };\n  if (!editor.modified',
    search: ': closeWidgetsMaybe(editor.widgets || [])\n  };\n  if (!editor.modified',
  },
  // v0.130.8 compares completions with the word before the cursor, so it hides "Auth::check"
  // for "Auth::ch". See getFilter in packages/vscode-compat-worker/src/Convert.ts.
  {
    directory: `static/${commit}/packages/completion-worker/dist`,
    expectedCount: 1,
    file: /^completionWorkerMain\.js$/,
    name: 'completions are compared with the text that they replace',
    replace:
      "const pattern = (completionItem.filterPrefix || '') + word.slice(completionItem.filterSkip || 0);\n    const result = pattern ? fuzzySearch(pattern, completionItem.filterText || label) : [0, 0];",
    search: 'const result = fuzzySearch(word, label);',
  },
  {
    directory: `static/${commit}/packages/completion-worker/dist`,
    expectedCount: 1,
    file: /^completionWorkerMain\.js$/,
    name: 'completions that start with the text that they replace are first',
    replace: 'if (pattern && (completionItem.filterText || label).toLowerCase().startsWith(pattern.toLowerCase())) {',
    search: 'if (label.toLowerCase().startsWith(word.toLowerCase())) {',
  },
  {
    directory: `static/${commit}/packages/completion-worker/dist`,
    expectedCount: 1,
    file: /^completionWorkerMain\.js$/,
    name: 'completions use the same word when they are opened as while typing',
    replace: "return (await getCompletionContext(editorUid)).wordBefore || '';",
    search: 'return getWordAtOffset(editorUid);',
  },
  {
    directory: `static/${commit}/packages/completion-worker/dist`,
    expectedCount: 1,
    file: /^completionWorkerMain\.js$/,
    name: 'completions are also compared if no word is before the cursor',
    replace:
      '  if (word === EmptyString$1 && !completionItems.some(item => item.filterPrefix)) {\n    return completionItems.map(addEmptyMatch);',
    search: '  if (word === EmptyString$1) {\n    return completionItems.map(addEmptyMatch);',
  },
]

const countOccurrences = (text: string, search: string): number => {
  return text.split(search).length - 1
}

export interface PatchResult {
  readonly name: string
  readonly files: readonly string[]
}

export const applyPatches = async (appRoot: string, patches: readonly Patch[]): Promise<PatchResult[]> => {
  const results: PatchResult[] = []
  for (const patch of patches) {
    const directory = join(appRoot, patch.directory)
    const fileNames = (await readdir(directory)).filter((fileName) => patch.file.test(fileName))
    let count = 0
    const files: string[] = []
    for (const fileName of fileNames) {
      const path = join(directory, fileName)
      const content = await readFile(path, 'utf8')
      const occurrences = countOccurrences(content, patch.search)
      if (occurrences === 0) {
        continue
      }
      count += occurrences
      files.push(relative(appRoot, path))
      await writeFile(
        path,
        content.replaceAll(patch.search, () => patch.replace),
      )
    }
    if (count !== patch.expectedCount) {
      throw new Error(
        `Patch "${patch.name}" matched ${count} times in ${patch.directory}, expected ${patch.expectedCount}`,
      )
    }
    results.push({ files, name: patch.name })
  }
  return results
}

export interface StaticConfig {
  readonly headers: readonly Record<string, string>[]
  readonly files: Record<string, number>
}

// The packaged app only serves static files listed in resources/app/config.json
// (`files` maps a url path to an index into `headers`). Register the bridge
// extension's browser-loaded files with the same headers as an existing
// builtin extension's manifest and worker entry.
export const registerStaticFiles = (
  config: StaticConfig,
  commit: string,
  extensionId: string,
  relativePaths: readonly string[],
  referenceExtensionId = 'builtin.git',
): StaticConfig => {
  const prefix = `/${commit}/extensions/`
  const referenceJson = config.files[`${prefix}${referenceExtensionId}/extension.json`]
  const referenceScript = Object.entries(config.files).find(
    ([path]) => path.startsWith(`${prefix}${referenceExtensionId}/dist/`) && path.endsWith('.js'),
  )?.[1]
  if (referenceJson === undefined || referenceScript === undefined) {
    throw new Error(`Cannot find the static file headers of ${referenceExtensionId} in config.json`)
  }
  const files = { ...config.files }
  for (const relativePath of relativePaths) {
    const path = `${prefix}${extensionId}/${relativePath}`
    if (path in files) {
      throw new Error(`${path} is already registered in config.json`)
    }
    if (relativePath.endsWith('.json')) {
      files[path] = referenceJson
    } else if (relativePath.endsWith('.js')) {
      files[path] = referenceScript
    } else {
      throw new Error(`Unsupported static file type: ${relativePath}`)
    }
  }
  return { ...config, files }
}
