// What the manifests of VS Code extensions contribute, in the form of Lvce Editor's
// extension manifest.
import coreLanguages from './coreLanguages.json' with { type: 'json' }

export type Manifest = Readonly<Record<string, any>>

const toArray = (value: any): readonly any[] => [value ?? []].flat()

export interface Command {
  readonly id: string
  readonly label: string
}

const getText = (value: any): string => (typeof value === 'object' ? value?.value : value) ?? ''

// Commands of the command palette. `when` is only evaluated if it is a constant: the
// context that the others depend on does not exist in Lvce Editor.
export const getCommands = (manifests: readonly Manifest[]): readonly Command[] => {
  const commands = manifests.flatMap(({ contributes = {} }) => {
    const hidden = new Set(
      toArray(contributes.menus?.commandPalette)
        .filter(({ when }) => when === 'false' || when === false)
        .map(({ command }) => command),
    )
    return toArray(contributes.commands)
      .filter(({ command }) => command && !hidden.has(command))
      .map(({ category, command, title }) => ({
        id: command,
        label: category ? `${getText(category)}: ${getText(title)}` : getText(title),
      }))
  })
  // Lvce Editor refuses a second command with the same id.
  return [...new Map(commands.map((command) => [command.id, command])).values()]
}

// Languages that Lvce Editor has itself, by file extension or file name (generated from
// its language-basics extensions).
const coreLanguageByFile: Readonly<Record<string, string>> = coreLanguages

export const coreLanguageIds: readonly string[] = [...new Set(Object.values(coreLanguageByFile))]

// Languages that are part of VS Code, but not of Lvce Editor. Extensions rely on them.
const vscodeLanguages = [
  { extensions: ['.bib'], id: 'bibtex' },
  { extensions: ['.clj', '.cljs', '.cljc', '.edn'], id: 'clojure' },
  { extensions: ['.cs', '.csx'], id: 'csharp' },
  { extensions: ['.diff', '.patch'], id: 'diff' },
  { extensions: ['.fs', '.fsi', '.fsx'], id: 'fsharp' },
  { extensions: ['.groovy', '.gradle'], filenames: ['Jenkinsfile'], id: 'groovy' },
  { extensions: ['.ini'], id: 'ini' },
  { extensions: ['.log'], id: 'log' },
  { extensions: ['.lua'], id: 'lua' },
  { extensions: ['.mak', '.mk'], filenames: ['Makefile', 'GNUmakefile'], id: 'makefile' },
  { extensions: ['.m'], id: 'objective-c' },
  { extensions: ['.php', '.phtml'], id: 'php' },
  { extensions: ['.properties', '.cfg', '.conf'], filenames: ['.npmrc'], id: 'properties' },
  { extensions: ['.pug', '.jade'], id: 'jade' },
  { extensions: ['.rst'], id: 'restructuredtext' },
  { extensions: ['.sql', '.dsql'], id: 'sql' },
  { extensions: ['.swift'], id: 'swift' },
  { extensions: ['.tex', '.ltx'], id: 'latex' },
  { extensions: ['.sty', '.cls'], id: 'tex' },
]

export interface Language {
  readonly id: string
  readonly extensions?: readonly string[]
  readonly fileNames?: readonly string[]
}

// Lvce Editor keeps its own language for files that it already knows.
export const getLanguages = (manifests: readonly Manifest[]): readonly Language[] => {
  const languages = new Map<string, { extensions: Set<string>; fileNames: Set<string> }>()
  const taken = new Set(Object.keys(coreLanguageByFile).map((key) => key.toLowerCase()))
  const add = (target: Set<string>, names: any): void => {
    for (const name of toArray(names)) {
      if (!taken.has(name.toLowerCase())) {
        taken.add(name.toLowerCase())
        target.add(name)
      }
    }
  }
  const contributed = manifests.flatMap(({ contributes }) => toArray(contributes?.languages))
  for (const { extensions, filenames, id } of [...contributed, ...vscodeLanguages]) {
    const language = languages.get(id) ?? { extensions: new Set(), fileNames: new Set() }
    languages.set(id, language)
    add(language.extensions, extensions)
    add(language.fileNames, filenames)
  }
  return [...languages]
    .filter(([, { extensions, fileNames }]) => extensions.size + fileNames.size > 0)
    .map(([id, { extensions, fileNames }]) => ({
      ...(extensions.size > 0 && { extensions: [...extensions] }),
      ...(fileNames.size > 0 && { fileNames: [...fileNames] }),
      id,
    }))
}

// Extensions that are active without a file of their language, for example to show
// something in the status bar.
export const needsStartup = (manifests: readonly Manifest[]): boolean => {
  return manifests.some(({ activationEvents }) =>
    toArray(activationEvents).some(
      (event) => event === '*' || event === 'onStartupFinished' || event.startsWith('workspaceContains:'),
    ),
  )
}
