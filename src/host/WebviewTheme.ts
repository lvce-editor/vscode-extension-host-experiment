// The theme of VS Code webviews. VS Code styles webviews with `--vscode-*` CSS
// variables on the html element and a `vscode-dark` or `vscode-light` class on
// the body. The bridge sends the CSS of Lvce Editor's active color theme
// (`:root { --SideBarBackground: #1b2020; ... }`), whose colors are mapped to
// VS Code's names here. Lvce Editor themes define fewer colors than VS Code, so
// VS Code's default theme (Dark Modern or Light Modern) supplies the others.
import { ColorThemeKind } from './VscodeTypes.ts'

// Sent by the bridge.
export interface LvceTheme {
  readonly id: string
  readonly css: string
}

export interface WebviewTheme {
  readonly id: string
  readonly name: string
  // A `ColorThemeKind`.
  readonly kind: number
  // Without the `--vscode-` prefix.
  readonly variables: Readonly<Record<string, string>>
}

const fontVariables: Record<string, string> = {
  'font-family': 'system-ui, "Ubuntu", "Droid Sans", sans-serif',
  'font-size': '13px',
  'font-weight': 'normal',
  'editor-font-family': '"Droid Sans Mono", "monospace", monospace',
  'editor-font-size': '14px',
  'editor-font-weight': 'normal',
}

// Dark Modern
const darkColors: Record<string, string> = {
  foreground: '#cccccc',
  descriptionForeground: '#9d9d9d',
  disabledForeground: '#cccccc80',
  errorForeground: '#f85149',
  focusBorder: '#0078d4',
  'icon-foreground': '#cccccc',
  'widget-border': '#313131',
  'widget-shadow': '#00000066',
  'editor-background': '#1f1f1f',
  'editor-foreground': '#cccccc',
  'editorWidget-background': '#202020',
  'editorWidget-foreground': '#cccccc',
  'editorWidget-border': '#454545',
  'sideBar-background': '#181818',
  'sideBar-foreground': '#cccccc',
  'sideBar-border': '#2b2b2b',
  'sideBarTitle-foreground': '#cccccc',
  'panel-background': '#181818',
  'panel-border': '#2b2b2b',
  'input-background': '#313131',
  'input-foreground': '#cccccc',
  'input-border': '#3c3c3c',
  'input-placeholderForeground': '#989898',
  'inputOption-activeBorder': '#2488db',
  'dropdown-background': '#313131',
  'dropdown-foreground': '#cccccc',
  'dropdown-border': '#3c3c3c',
  'checkbox-background': '#313131',
  'checkbox-border': '#3c3c3c',
  'button-background': '#0078d4',
  'button-foreground': '#ffffff',
  'button-hoverBackground': '#026ec1',
  'button-border': '#ffffff12',
  'button-secondaryBackground': '#313131',
  'button-secondaryForeground': '#cccccc',
  'button-secondaryHoverBackground': '#3c3c3c',
  'badge-background': '#616161',
  'badge-foreground': '#f8f8f8',
  'list-hoverBackground': '#2a2d2e',
  'list-activeSelectionBackground': '#04395e',
  'list-activeSelectionForeground': '#ffffff',
  'list-inactiveSelectionBackground': '#37373d',
  'toolbar-hoverBackground': '#5a5d5e50',
  'textLink-foreground': '#4daafc',
  'textLink-activeForeground': '#4daafc',
  'textPreformat-foreground': '#d0d0d0',
  'textPreformat-background': '#3c3c3c',
  'textCodeBlock-background': '#2b2b2b',
  'textBlockQuote-background': '#2b2b2b',
  'textBlockQuote-border': '#616161',
  'scrollbarSlider-background': '#79797966',
  'scrollbarSlider-hoverBackground': '#646464b3',
  'scrollbarSlider-activeBackground': '#bfbfbf66',
  'progressBar-background': '#0078d4',
  'menu-background': '#1f1f1f',
  'menu-foreground': '#cccccc',
  'menu-selectionBackground': '#0078d4',
  'menu-border': '#454545',
  'notifications-background': '#1f1f1f',
  'notifications-foreground': '#cccccc',
  'editorError-foreground': '#f14c4c',
  'editorWarning-foreground': '#cca700',
  'editorInfo-foreground': '#3794ff',
  'diffEditor-insertedTextBackground': '#9ccc2c33',
  'diffEditor-removedTextBackground': '#ff000033',
  'gitDecoration-addedResourceForeground': '#81b88b',
  'gitDecoration-deletedResourceForeground': '#c74e39',
  'gitDecoration-modifiedResourceForeground': '#e2c08d',
}

// Light Modern
const lightColors: Record<string, string> = {
  foreground: '#3b3b3b',
  descriptionForeground: '#3b3b3b',
  disabledForeground: '#61616180',
  errorForeground: '#f85149',
  focusBorder: '#005fb8',
  'icon-foreground': '#3b3b3b',
  'widget-border': '#e5e5e5',
  'widget-shadow': '#00000029',
  'editor-background': '#ffffff',
  'editor-foreground': '#3b3b3b',
  'editorWidget-background': '#f8f8f8',
  'editorWidget-foreground': '#3b3b3b',
  'editorWidget-border': '#c8c8c8',
  'sideBar-background': '#f8f8f8',
  'sideBar-foreground': '#3b3b3b',
  'sideBar-border': '#e5e5e5',
  'sideBarTitle-foreground': '#3b3b3b',
  'panel-background': '#f8f8f8',
  'panel-border': '#e5e5e5',
  'input-background': '#ffffff',
  'input-foreground': '#3b3b3b',
  'input-border': '#cecece',
  'input-placeholderForeground': '#767676',
  'inputOption-activeBorder': '#005fb8',
  'dropdown-background': '#ffffff',
  'dropdown-foreground': '#3b3b3b',
  'dropdown-border': '#cecece',
  'checkbox-background': '#f8f8f8',
  'checkbox-border': '#cecece',
  'button-background': '#005fb8',
  'button-foreground': '#ffffff',
  'button-hoverBackground': '#0258a8',
  'button-border': '#0000001a',
  'button-secondaryBackground': '#e5e5e5',
  'button-secondaryForeground': '#3b3b3b',
  'button-secondaryHoverBackground': '#cccccc',
  'badge-background': '#cccccc',
  'badge-foreground': '#3b3b3b',
  'list-hoverBackground': '#f2f2f2',
  'list-activeSelectionBackground': '#e8e8e8',
  'list-activeSelectionForeground': '#000000',
  'list-inactiveSelectionBackground': '#e4e6f1',
  'toolbar-hoverBackground': '#b8b8b850',
  'textLink-foreground': '#005fb8',
  'textLink-activeForeground': '#005fb8',
  'textPreformat-foreground': '#3b3b3b',
  'textPreformat-background': '#0000001f',
  'textCodeBlock-background': '#f8f8f8',
  'textBlockQuote-background': '#f8f8f8',
  'textBlockQuote-border': '#e5e5e5',
  'scrollbarSlider-background': '#64646466',
  'scrollbarSlider-hoverBackground': '#646464b3',
  'scrollbarSlider-activeBackground': '#00000099',
  'progressBar-background': '#005fb8',
  'menu-background': '#ffffff',
  'menu-foreground': '#3b3b3b',
  'menu-selectionBackground': '#005fb8',
  'menu-border': '#cecece',
  'notifications-background': '#ffffff',
  'notifications-foreground': '#3b3b3b',
  'editorError-foreground': '#e51400',
  'editorWarning-foreground': '#bf8803',
  'editorInfo-foreground': '#1a85ff',
  'diffEditor-insertedTextBackground': '#9ccc2c40',
  'diffEditor-removedTextBackground': '#ff000033',
  'gitDecoration-addedResourceForeground': '#587c0c',
  'gitDecoration-deletedResourceForeground': '#ad0707',
  'gitDecoration-modifiedResourceForeground': '#895503',
}

// VS Code color -> Lvce Editor colors, the first one that the theme defines is used.
const colorNames: Record<string, readonly string[]> = {
  foreground: ['WorkbenchForeground', 'SideBarForeground'],
  descriptionForeground: ['DescriptionForeground'],
  errorForeground: ['ErrorForeground'],
  focusBorder: ['FocusBorder', 'FocusOutline'],
  contrastBorder: ['ContrastBorder'],
  'icon-foreground': ['WorkbenchForeground', 'SideBarForeground'],
  // Lvce Editor paints its editor with MainBackground.
  'editor-background': ['MainBackground', 'EditorBackground', 'EditorBackGround'],
  'editorWidget-background': ['WidgetBackground', 'QuickPickBackground'],
  'editorWidget-foreground': ['WidgetForeground'],
  'sideBar-background': ['SideBarBackground', 'MainBackground'],
  'sideBar-foreground': ['SideBarForeground', 'WorkbenchForeground'],
  'sideBar-border': ['SideBarBorder', 'PanelBorderTopColor'],
  'sideBarTitle-foreground': ['SideBarForeground', 'WorkbenchForeground'],
  'panel-background': ['PanelBackground', 'MainBackground'],
  'panel-border': ['PanelBorder', 'PanelBorderTopColor'],
  'input-background': ['InputBoxBackground', 'InputBackground'],
  'input-foreground': ['InputBoxForeground', 'InputForeground'],
  'input-border': ['InputBoxBorder'],
  'input-placeholderForeground': ['InputBoxPlaceholderForeground'],
  'dropdown-background': ['DropDownBackground'],
  'dropdown-foreground': ['DropDownForeground'],
  'button-background': ['ButtonBackground', 'SplitButtonBackground'],
  'button-foreground': ['ButtonForeground', 'SplitButtonForeground'],
  'button-hoverBackground': ['ButtonHoverBackground', 'SplitButtonHoverBackground'],
  'button-secondaryBackground': ['ButtonSecondaryBackground'],
  'button-secondaryForeground': ['ButtonSecondaryForeground'],
  'button-secondaryHoverBackground': ['ButtonSecondaryHoverBackground'],
  'badge-background': ['BadgeBackground'],
  'badge-foreground': ['BadgeForeground'],
  'list-hoverBackground': ['ListHoverBackground'],
  'list-activeSelectionBackground': ['ListActiveSelectionBackground'],
  'list-activeSelectionForeground': ['ListActiveSelectionForeground'],
  'list-inactiveSelectionBackground': ['ListInactiveSelectionBackground'],
  'textLink-foreground': ['TextLinkForeground', 'LinkForeground'],
  'textLink-activeForeground': ['TextLinkForeground', 'LinkForeground'],
  'scrollbarSlider-background': ['EditorScrollBarBackground'],
  'menu-background': ['MenuBackground', 'ContextMenuBackground'],
  'menu-foreground': ['MenuForeground', 'ContextMenuForeground'],
  'menu-selectionBackground': ['MenuItemHoverBackground'],
  'notifications-background': ['WidgetBackground', 'QuickPickBackground'],
  'notifications-foreground': ['WidgetForeground'],
  'editorInfo-foreground': ['InfoIconForeground'],
  'diffEditor-insertedTextBackground': ['DiffEditorInsertedTextBackground'],
  'diffEditor-removedTextBackground': ['DiffEditorRemovedTextBackground'],
}

export const defaultTheme: WebviewTheme = {
  id: 'Default Dark Modern',
  kind: ColorThemeKind.Dark,
  name: 'Dark Modern',
  variables: { ...fontVariables, ...darkColors },
}

// Theme values end up in the style of a webview, so only plain colors are accepted.
const colorRegex = /^(?:#[\da-f]{3,8}|(?:rgb|hsl)a?\([\d\s.,%/+-]+\)|[a-z]+)$/i

// The colors in the `:root` rule of a Lvce Editor color theme.
export const parseThemeColors = (css: string): Map<string, string> => {
  const colors = new Map<string, string>()
  const root = /:root\s*\{([^}]*)\}/.exec(css)?.[1] || ''
  for (const [, name, value] of root.matchAll(/--([\w-]+)\s*:([^;]*);/g)) {
    const color = value.trim()
    if (colorRegex.test(color)) {
      colors.set(name, color)
    }
  }
  return colors
}

const parseRgb = (color: string): readonly number[] | undefined => {
  if (color.startsWith('#')) {
    const hex = color.slice(1)
    const digits = hex.length < 6 ? [...hex].map((digit) => digit + digit).join('') : hex
    return [0, 2, 4].map((index) => Number.parseInt(digits.slice(index, index + 2), 16))
  }
  if (/^rgb/i.test(color)) {
    const values = color
      .match(/[\d.]+/g)
      ?.slice(0, 3)
      .map(Number)
    return values?.length === 3 ? values : undefined
  }
  return undefined
}

const isLight = (color: string | undefined): boolean => {
  const rgb = color && parseRgb(color)
  if (!rgb) {
    return false
  }
  const [red, green, blue] = rgb
  return (red * 299 + green * 587 + blue * 114) / 1000 >= 128
}

const getKind = (colors: ReadonlyMap<string, string>, light: boolean): number => {
  if (colors.has('ContrastBorder')) {
    return light ? ColorThemeKind.HighContrastLight : ColorThemeKind.HighContrast
  }
  return light ? ColorThemeKind.Light : ColorThemeKind.Dark
}

// Without a (valid) Lvce Editor theme, webviews get VS Code's default dark theme.
export const createWebviewTheme = (theme: LvceTheme | undefined): WebviewTheme => {
  const colors = parseThemeColors(typeof theme?.css === 'string' ? theme.css : '')
  if (!theme || colors.size === 0) {
    return defaultTheme
  }
  const mapped: Record<string, string> = {}
  for (const [name, candidates] of Object.entries(colorNames)) {
    const candidate = candidates.find((lvceName) => colors.has(lvceName))
    if (candidate) {
      mapped[name] = colors.get(candidate)!
    }
  }
  // The background decides, because the `type` in Lvce Editor's theme files is
  // not reliable (the light theme "ayu" has the type "dark").
  const light = isLight(mapped['editor-background'])
  // VS Code's default colors for these would not fit the theme's background.
  for (const name of ['button', 'badge', 'list-activeSelection']) {
    const [background, foreground] = name.includes('-')
      ? [`${name}Background`, `${name}Foreground`]
      : [`${name}-background`, `${name}-foreground`]
    if (mapped[background]) {
      mapped[foreground] ||= isLight(mapped[background]) ? '#000000' : '#ffffff'
    }
  }
  if (mapped['button-background']) {
    mapped['button-hoverBackground'] ||= mapped['button-background']
  }
  const id = String(theme.id || 'lvce')
  return {
    id,
    kind: getKind(colors, light),
    name: id,
    variables: { ...fontVariables, ...(light ? lightColors : darkColors), ...mapped },
  }
}

// Same classes and `data-vscode-theme-kind` values as VS Code.
const kindClasses: Record<number, readonly string[]> = {
  [ColorThemeKind.Light]: ['vscode-light'],
  [ColorThemeKind.Dark]: ['vscode-dark'],
  [ColorThemeKind.HighContrast]: ['vscode-high-contrast'],
  [ColorThemeKind.HighContrastLight]: ['vscode-high-contrast-light', 'vscode-high-contrast'],
}

// Part of the script that runs in the webview before the extension's scripts.
export const getThemeScript = (theme: WebviewTheme): string => {
  const style = Object.entries(theme.variables)
    .map(([name, value]) => `--vscode-${name}: ${value};`)
    .join(' ')
  const classes = kindClasses[theme.kind]
  const data = { vscodeThemeId: theme.id, vscodeThemeKind: classes[0], vscodeThemeName: theme.name }
  return `const applyTheme = () => {
    document.documentElement.style.cssText += ${JSON.stringify(style)}
    const applyBody = () => {
      document.body.classList.add(...${JSON.stringify(classes)})
      Object.assign(document.body.dataset, ${JSON.stringify(data).replaceAll('<', '\\u003c')})
    }
    if (document.body) {
      applyBody()
    } else {
      document.addEventListener('DOMContentLoaded', applyBody, { once: true })
    }
  }
  applyTheme()`
}

const isDark = (theme: WebviewTheme): boolean => {
  return theme.kind === ColorThemeKind.Dark || theme.kind === ColorThemeKind.HighContrast
}

// Part of the script that runs in the webview before the extension's scripts.
// Chromium paints an opaque, almost black canvas behind a frame with a dark color
// scheme, because the frame around it has none. A transparent page that sets
// `color-scheme: dark`, like Codex while it loads, would hide the editor's
// background, so it gets that background itself. (The outer frame cannot follow
// the page's color scheme instead: it would be late, and Chromium paints a white
// canvas in the meantime.) A dark page in a light theme keeps the canvas, because
// its text would not be readable on the theme's background.
export const getCanvasScript = (theme: WebviewTheme): string => {
  if (!isDark(theme)) {
    return ''
  }
  return `const canvasRoot = document.documentElement
  const canvasBackground = 'var(--vscode-editor-background)'
  const isTransparent = (element) => {
    const { backgroundColor, backgroundImage } = getComputedStyle(element)
    return backgroundColor === 'rgba(0, 0, 0, 0)' && backgroundImage === 'none'
  }
  const hasDarkCanvas = () => {
    const names = getComputedStyle(canvasRoot).colorScheme.split(' ')
    const dark = names.includes('dark') && (!names.includes('light') || matchMedia('(prefers-color-scheme: dark)').matches)
    return dark && isTransparent(canvasRoot) && (!document.body || isTransparent(document.body))
  }
  let ownsBackground = false
  const updateCanvas = () => {
    if (ownsBackground && canvasRoot.style.backgroundColor === canvasBackground) {
      canvasRoot.style.backgroundColor = ''
    }
    ownsBackground = hasDarkCanvas()
    if (ownsBackground) {
      canvasRoot.style.backgroundColor = canvasBackground
    }
    // Not the changes above.
    canvasObserver.takeRecords()
  }
  const canvasObserver = new MutationObserver(updateCanvas)
  const observeCanvas = () => {
    canvasObserver.observe(canvasRoot, { attributes: true })
    if (document.body) {
      canvasObserver.observe(document.body, { attributes: true })
    }
    if (document.head) {
      canvasObserver.observe(document.head, { attributes: true, characterData: true, childList: true, subtree: true })
    }
    updateCanvas()
  }
  document.addEventListener('DOMContentLoaded', observeCanvas, { once: true })
  // Style sheets apply when they have loaded.
  document.addEventListener('load', updateCanvas, true)
  // A busy page gets the load event of a style sheet only after it was painted
  // with it, so each frame is checked before it is painted while the page loads.
  const checkFrame = () => {
    const isLoading = document.readyState !== 'complete'
    if (!isLoading || !ownsBackground) {
      updateCanvas()
    }
    if (isLoading) {
      requestAnimationFrame(checkFrame)
    }
  }
  observeCanvas()
  checkFrame()`
}

// Default styles of VS Code webviews (like VS Code's own webview defaults and
// its form controls), built from the --vscode-* variables above. They are in a
// cascade layer that is declared before any extension layer, so extension
// styles override them, and unlayered extension rules always win. Form controls
// use `:where()`, which has no specificity.
export const defaultStyles = `@layer lvce-webview-defaults {
  body {
    color: var(--vscode-foreground);
    font-family: var(--vscode-font-family);
    font-size: var(--vscode-font-size);
    font-weight: var(--vscode-font-weight);
  }
  a {
    color: var(--vscode-textLink-foreground);
  }
  a:hover,
  a:active {
    color: var(--vscode-textLink-activeForeground);
  }
  code,
  kbd,
  pre {
    font-family: var(--vscode-editor-font-family);
    font-size: var(--vscode-editor-font-size);
    font-weight: var(--vscode-editor-font-weight);
  }
  code {
    color: var(--vscode-textPreformat-foreground);
    background-color: var(--vscode-textPreformat-background);
    padding: 1px 3px;
    border-radius: 4px;
  }
  pre {
    color: var(--vscode-textPreformat-foreground);
    background-color: var(--vscode-textCodeBlock-background);
    padding: 8px 12px;
    border-radius: 4px;
    overflow: auto;
  }
  blockquote {
    background-color: var(--vscode-textBlockQuote-background);
    border-left: 4px solid var(--vscode-textBlockQuote-border);
    margin: 0;
    padding: 0 16px;
  }
  :where(:focus-visible) {
    outline: 1px solid var(--vscode-focusBorder);
    outline-offset: -1px;
  }
  :where(input:not([type]), input[type='text'], input[type='search'], input[type='url'], input[type='email'], input[type='password'], input[type='number'], textarea) {
    background-color: var(--vscode-input-background);
    color: var(--vscode-input-foreground);
    border: 1px solid var(--vscode-input-border);
  }
  :where(input, textarea)::placeholder {
    color: var(--vscode-input-placeholderForeground);
  }
  :where(select) {
    background-color: var(--vscode-dropdown-background);
    color: var(--vscode-dropdown-foreground);
    border: 1px solid var(--vscode-dropdown-border);
  }
  :where(button, input[type='button'], input[type='submit'], input[type='reset']) {
    background-color: var(--vscode-button-background);
    color: var(--vscode-button-foreground);
    border: 1px solid var(--vscode-button-border);
  }
  :where(button, input[type='button'], input[type='submit'], input[type='reset']):hover {
    background-color: var(--vscode-button-hoverBackground);
  }
  ::-webkit-scrollbar {
    width: 10px;
    height: 10px;
  }
  ::-webkit-scrollbar-thumb {
    background-color: var(--vscode-scrollbarSlider-background);
  }
  ::-webkit-scrollbar-thumb:hover {
    background-color: var(--vscode-scrollbarSlider-hoverBackground);
  }
  ::-webkit-scrollbar-thumb:active {
    background-color: var(--vscode-scrollbarSlider-activeBackground);
  }
}`

// Path of the default styles on the webview's server. The API script links them
// before the extension's styles. A link is not an inline style, so a CSP that
// allows the webview's own origin for styles (`style-src ${cspSource}`) keeps
// them without 'unsafe-inline'. Empty `<style>` elements and adopted style
// sheets do not work: a CSP blocks the former, and adopted sheets would come
// after the extension's own layers.
export const defaultStylesPath = 'vscode-defaults.css'

// Part of the script that runs in the webview before the extension's scripts.
// A CSP that blocks the stylesheet only loses the default styles.
export const getDefaultStyleScript = (): string => {
  return `try {
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = new URL('/${defaultStylesPath}', location.href).href
    ;(document.head || document.documentElement).append(link)
  } catch {
    // The webview works without the default styles.
  }`
}
