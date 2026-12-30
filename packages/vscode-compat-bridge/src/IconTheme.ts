// Converts a file icon theme of a VS Code extension to Lvce Editor's format, which knows
// only icons with an image, by file name, extension, folder name and language.

interface Associations {
  readonly file?: string
  readonly folder?: string
  readonly folderExpanded?: string
  readonly rootFolder?: string
  readonly rootFolderExpanded?: string
  readonly fileExtensions?: Readonly<Record<string, string>>
  readonly fileNames?: Readonly<Record<string, string>>
  readonly folderNames?: Readonly<Record<string, string>>
  readonly folderNamesExpanded?: Readonly<Record<string, string>>
  readonly languageIds?: Readonly<Record<string, string>>
}

export interface VscodeIconTheme extends Associations {
  readonly iconDefinitions?: Readonly<Record<string, { readonly iconPath?: string }>>
}

export interface LvceIconTheme {
  readonly iconDefinitions: Readonly<Record<string, string>>
  readonly fileExtensions: Readonly<Record<string, string>>
  readonly fileNames: Readonly<Record<string, string>>
  readonly folderNames: Readonly<Record<string, string>>
  readonly folderNamesExpanded: Readonly<Record<string, string>>
  readonly languageIds: Readonly<Record<string, string>>
}

// `resolvePath` turns a path of the theme file into one below the Lvce Editor extension.
export const convertIconTheme = (theme: VscodeIconTheme, resolvePath: (path: string) => string): LvceIconTheme => {
  const icons = new Map<string, string>()
  for (const [id, { iconPath }] of Object.entries(theme.iconDefinitions ?? {})) {
    if (iconPath) {
      icons.set(id, resolvePath(iconPath))
    }
  }
  const defaults = {
    _file: theme.file,
    _folder: theme.folder,
    _folder_open: theme.folderExpanded ?? theme.folder,
    _root_folder: theme.rootFolder ?? theme.folder,
    _root_folder_open: theme.rootFolderExpanded ?? theme.folderExpanded ?? theme.folder,
  }
  for (const [name, id] of Object.entries(defaults)) {
    const path = id && icons.get(id)
    if (path) {
      icons.set(name, path)
    }
  }
  const convert = (associations: Readonly<Record<string, string>> = {}): Record<string, string> => {
    return Object.fromEntries(
      Object.entries(associations)
        .filter(([, id]) => icons.has(id))
        .map(([key, id]) => [key.toLowerCase(), id]),
    )
  }
  const languageIds = convert(theme.languageIds)
  return {
    fileExtensions: convert(theme.fileExtensions),
    fileNames: convert(theme.fileNames),
    folderNames: convert(theme.folderNames),
    folderNamesExpanded: convert(theme.folderNamesExpanded),
    iconDefinitions: Object.fromEntries(icons),
    // Lvce Editor has its own id for this language.
    languageIds: { ...languageIds, ...(languageIds.javascriptreact && { jsx: languageIds.javascriptreact }) },
  }
}
