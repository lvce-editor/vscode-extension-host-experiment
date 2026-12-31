// The tab icons of VS Code webviews. Lvce Editor shows an icon by its url. The
// webview server only answers for open panels, so local icons become data urls.
import { readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import * as Types from './VscodeTypes.ts'
import type { WebviewTheme } from './WebviewTheme.ts'

const { ColorThemeKind, Uri } = Types

export type WebviewIcon =
  // `WebviewPanel.iconPath`
  | { readonly type: 'image'; readonly light: Types.Uri; readonly dark: Types.Uri }
  // The icon of a view container. VS Code uses its shape only and draws it in the color of the theme.
  | { readonly type: 'mask'; readonly path: string }

// Lvce Editor saves the icon with its tab.
const maxIconSize = 512 * 1024

const imageTypes: Record<string, string> = {
  gif: 'image/gif',
  ico: 'image/x-icon',
  jpeg: 'image/jpeg',
  jpg: 'image/jpeg',
  png: 'image/png',
  svg: 'image/svg+xml',
  webp: 'image/webp',
}

const readIcon = (path: string): string => {
  const type = imageTypes[path.slice(path.lastIndexOf('.') + 1).toLowerCase()]
  if (!type) {
    throw new Error('unsupported image type')
  }
  const stats = statSync(path)
  if (!stats.isFile() || stats.size > maxIconSize) {
    throw new Error(`not a file of at most ${maxIconSize} bytes`)
  }
  return `data:${type};base64,${readFileSync(path).toString('base64')}`
}

const getImageUrl = (uri: Types.Uri): string => {
  if (uri.scheme === 'file') {
    return readIcon(uri.fsPath)
  }
  if (uri.scheme === 'https' || uri.scheme === 'data') {
    return uri.toString(true)
  }
  throw new Error(`unsupported scheme ${uri.scheme}`)
}

// An svg that fills the shape of the image with one color.
const createMaskedIcon = (image: string, color: string): string => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16"><filter id="mask" x="0" y="0" width="1" height="1"><feFlood flood-color="${color}"/><feComposite in2="SourceAlpha" operator="in"/></filter><image href="${image}" width="16" height="16" filter="url(#mask)"/></svg>`
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`
}

const isLight = (theme: WebviewTheme): boolean => {
  return theme.kind === ColorThemeKind.Light || theme.kind === ColorThemeKind.HighContrastLight
}

// The url of the icon in the color theme. Throws if the image cannot be used.
export const getIconUrl = (icon: WebviewIcon, theme: WebviewTheme): string => {
  if (icon.type === 'mask') {
    return createMaskedIcon(readIcon(icon.path), theme.variables['icon-foreground'])
  }
  return getImageUrl(isLight(theme) ? icon.light : icon.dark)
}

// `iconPath` is a uri or a uri for light and one for dark themes.
export const parseIconPath = (iconPath: any): WebviewIcon | undefined => {
  if (Uri.isUri(iconPath)) {
    return { dark: iconPath, light: iconPath, type: 'image' }
  }
  if (Uri.isUri(iconPath?.light) && Uri.isUri(iconPath?.dark)) {
    return { dark: iconPath.dark, light: iconPath.light, type: 'image' }
  }
  return undefined
}

// The icon of a contributed view container. Codicons (`$(name)`) have no image file.
export const parseContainerIcon = (extensionPath: string, icon: unknown): WebviewIcon | undefined => {
  if (typeof icon !== 'string' || !icon || icon.startsWith('$(')) {
    return undefined
  }
  return { path: join(extensionPath, icon), type: 'mask' }
}
