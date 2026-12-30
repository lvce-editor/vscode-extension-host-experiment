// Configuration as VS Code's host expects it: defaults of the extensions' manifests
// plus the user's settings.
type Settings = Readonly<Record<string, unknown>>

interface Overrides {
  readonly identifiers: readonly string[]
  readonly keys: readonly string[]
  readonly contents: Record<string, any>
}

export interface ConfigurationModel {
  readonly contents: Record<string, any>
  readonly keys: readonly string[]
  readonly overrides: readonly Overrides[]
}

// Settings of VS Code itself that extensions read.
const coreDefaults: Settings = {
  'editor.formatOnSave': false,
  'editor.insertSpaces': true,
  'editor.quickSuggestions': { comments: 'off', other: 'on', strings: 'off' },
  'editor.rulers': [],
  'editor.tabSize': 4,
  'editor.wordWrap': 'off',
  'editor.wordWrapColumn': 80,
  'files.associations': {},
  'files.encoding': 'utf8',
  'files.eol': '\n',
  'files.exclude': { '**/.git': true },
  'files.watcherExclude': {},
  'http.proxySupport': 'off',
  'search.exclude': { '**/node_modules': true },
  // Extensions such as YAML otherwise ask for telemetry consent.
  'telemetry.telemetryLevel': 'off',
  // Even Better TOML 0.21.2 cannot decode the current schema catalog and then publishes no diagnostics.
  'evenBetterToml.schema.enabled': false,
}

const isObject = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const setNested = (contents: Record<string, any>, key: string, value: unknown): void => {
  const parts = key.split('.')
  let target = contents
  for (const part of parts.slice(0, -1)) {
    // A setting and a prefix of another one can have the same name ("a" and "a.b").
    if (!isObject(target[part])) {
      target[part] = {}
    }
    target = target[part]
  }
  target[parts.at(-1)!] = value
}

// Language specific settings: "[markdown]" or "[markdown][yaml]".
const overridePattern = /^(\[[^\]]+\])+$/

export const createConfigurationModel = (settings: Settings): ConfigurationModel => {
  const contents: Record<string, any> = {}
  const keys: string[] = []
  const overrides: Overrides[] = []
  for (const [key, value] of Object.entries(settings)) {
    if (value === undefined) {
      continue
    }
    keys.push(key)
    if (overridePattern.test(key) && isObject(value)) {
      const model = createConfigurationModel(value)
      overrides.push({ contents: model.contents, identifiers: key.slice(1, -1).split(']['), keys: model.keys })
      contents[key] = value
    } else {
      setNested(contents, key, structuredClone(value))
    }
  }
  return { contents, keys, overrides }
}

const typeDefaults: Readonly<Record<string, unknown>> = {
  array: [],
  boolean: false,
  integer: 0,
  null: null,
  number: 0,
  object: {},
  string: '',
}

const getDefault = (property: any): unknown => {
  if (property.default !== undefined) {
    return property.default
  }
  const type = Array.isArray(property.type) ? property.type[0] : property.type
  // Like VS Code's getDefaultValue.
  return type in typeDefaults ? typeDefaults[type] : null
}

export const getDefaultSettings = (manifests: readonly Record<string, any>[]): Settings => {
  const defaults: Record<string, unknown> = {}
  for (const { contributes = {} } of manifests) {
    for (const configuration of [contributes.configuration ?? []].flat()) {
      for (const [key, property] of Object.entries(configuration.properties ?? {})) {
        defaults[key] = getDefault(property)
      }
    }
  }
  Object.assign(defaults, coreDefaults)
  for (const { contributes = {} } of manifests) {
    Object.assign(defaults, contributes.configurationDefaults)
  }
  return defaults
}

export const createConfiguration = (manifests: readonly Record<string, any>[], userSettings: Settings) => {
  const empty = createConfigurationModel({})
  return {
    application: empty,
    configurationScopes: [],
    defaults: createConfigurationModel(getDefaultSettings(manifests)),
    folders: [],
    policy: empty,
    userLocal: createConfigurationModel(userSettings),
    userRemote: empty,
    workspace: empty,
  }
}
