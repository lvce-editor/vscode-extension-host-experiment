// Converts a color theme of a VS Code extension to Lvce Editor's format. Lvce Editor has
// its own color names, and one color per token type instead of TextMate scopes.

export interface VscodeColorTheme {
  readonly type?: string
  readonly colors?: Readonly<Record<string, string | null>>
  readonly tokenColors?: readonly {
    readonly scope?: string | readonly string[]
    readonly settings?: { readonly foreground?: string }
  }[]
}

export interface LvceColorTheme {
  readonly type: string
  readonly colors: Readonly<Record<string, string>>
  readonly tokenColors: readonly { readonly foreground: string; readonly name: string }[]
}

// Lvce Editor's color -> the VS Code colors it is taken from. The first one that the theme has wins.
const workbenchColors: Readonly<Record<string, readonly string[]>> = {
  ActivityBarActiveBackground: ['activityBar.activeBackground', 'activityBar.background', 'editor.background'],
  ActivityBarActiveForeground: ['activityBar.foreground', 'foreground', 'editor.foreground'],
  ActivityBarBackground: ['activityBar.background', 'sideBar.background', 'editor.background'],
  ActivityBarForeground: [
    'activityBar.inactiveForeground',
    'activityBar.foreground',
    'foreground',
    'editor.foreground',
  ],
  BadgeBackground: ['activityBarBadge.background', 'badge.background', 'button.background'],
  BadgeForeground: ['activityBarBadge.foreground', 'badge.foreground', 'button.foreground'],
  ButtonBackground: ['button.background'],
  ButtonForeground: ['button.foreground'],
  ButtonSecondaryBackground: ['button.secondaryBackground', 'input.background'],
  ButtonSecondaryForeground: ['button.secondaryForeground', 'input.foreground'],
  CompletionHighlightForeground: ['editorSuggestWidget.highlightForeground', 'list.highlightForeground'],
  CompletionListBackground: ['editorSuggestWidget.background', 'editorWidget.background', 'editor.background'],
  CompletionListBorder: ['editorSuggestWidget.border', 'editorWidget.border', 'widget.border'],
  CompletionListForeground: ['editorSuggestWidget.foreground', 'editorWidget.foreground', 'editor.foreground'],
  CompletionListItemActiveBackground: ['editorSuggestWidget.selectedBackground', 'list.activeSelectionBackground'],
  CompletionListItemActiveForeground: ['editorSuggestWidget.selectedForeground', 'list.activeSelectionForeground'],
  CompletionListItemHoverBackground: ['list.hoverBackground'],
  ContextMenuBackground: ['menu.background', 'dropdown.background', 'editorWidget.background', 'editor.background'],
  ContextMenuForeground: ['menu.foreground', 'dropdown.foreground', 'foreground', 'editor.foreground'],
  DescriptionForeground: ['descriptionForeground'],
  DiffEditorInsertedLineBackground: ['diffEditor.insertedLineBackground', 'diffEditor.insertedTextBackground'],
  DiffEditorInsertedTextBackground: ['diffEditor.insertedTextBackground'],
  DiffEditorRemovedLineBackground: ['diffEditor.removedLineBackground', 'diffEditor.removedTextBackground'],
  DiffEditorRemovedTextBackground: ['diffEditor.removedTextBackground'],
  DropDownBackground: ['dropdown.background', 'input.background'],
  DropDownForeground: ['dropdown.foreground', 'input.foreground'],
  EditorBackGround: ['editor.background'],
  EditorBackground: ['editor.background'],
  EditorCursorBackground: ['editorCursor.foreground', 'editor.foreground'],
  EditorForeground: ['editor.foreground', 'foreground'],
  EditorLineNumberForeground: ['editorLineNumber.foreground'],
  EditorScrollBarBackground: ['scrollbarSlider.background'],
  EditorSelectionBackground: ['editor.selectionBackground', 'selection.background'],
  EditorWidgetBackground: ['editorWidget.background', 'editor.background'],
  ErrorForeground: ['errorForeground', 'editorError.foreground'],
  FocusBorder: ['focusBorder'],
  FocusOutline: ['focusBorder'],
  HoverWidgetBackground: ['editorHoverWidget.background', 'editorWidget.background', 'editor.background'],
  InputBackground: ['input.background'],
  InputBorder: ['input.border'],
  InputBoxBackground: ['input.background'],
  InputBoxBorder: ['input.border'],
  InputBoxForeground: ['input.foreground', 'foreground'],
  InputBoxPlaceholderForeground: ['input.placeholderForeground'],
  InputForeground: ['input.foreground', 'foreground'],
  LinkForeground: ['textLink.foreground', 'editorLink.activeForeground'],
  ListActiveSelectionBackground: ['list.activeSelectionBackground', 'list.focusBackground'],
  ListActiveSelectionForeground: ['list.activeSelectionForeground', 'list.focusForeground', 'foreground'],
  ListForeground: ['sideBar.foreground', 'foreground', 'editor.foreground'],
  ListHoverBackground: ['list.hoverBackground'],
  ListHoverForeground: ['list.hoverForeground', 'foreground', 'editor.foreground'],
  ListInactiveSelectionBackground: ['list.inactiveSelectionBackground', 'list.activeSelectionBackground'],
  MainBackground: ['editor.background'],
  MenuBackground: ['menu.background', 'dropdown.background', 'editorWidget.background', 'editor.background'],
  MenuForeground: ['menu.foreground', 'dropdown.foreground', 'foreground', 'editor.foreground'],
  MenuItemHoverBackground: ['menu.selectionBackground', 'list.activeSelectionBackground'],
  MenuItemHoverForeground: ['menu.selectionForeground', 'list.activeSelectionForeground'],
  PanelBackground: ['panel.background', 'editor.background'],
  PanelBorderTopColor: ['panel.border', 'editorGroup.border', 'contrastBorder'],
  PanelTabActiveForeground: ['panelTitle.activeForeground', 'foreground', 'editor.foreground'],
  PanelTabForeground: ['panelTitle.inactiveForeground', 'foreground', 'editor.foreground'],
  PanelTabHoverForeground: ['panelTitle.activeForeground', 'foreground', 'editor.foreground'],
  QuickPickBackground: ['quickInput.background', 'editorWidget.background', 'editor.background'],
  QuickPickInputBackground: ['input.background'],
  SideBarBackground: ['sideBar.background', 'editor.background'],
  SideBarBorder: ['sideBar.border'],
  SideBarForeground: ['sideBar.foreground', 'foreground', 'editor.foreground'],
  SplitButtonBackground: ['button.background'],
  SplitButtonForeground: ['button.foreground'],
  SplitButtonHoverBackground: ['button.hoverBackground', 'button.background'],
  StatusBarBackground: ['statusBar.background', 'sideBar.background', 'editor.background'],
  StatusBarBorderTopColor: ['statusBar.border', 'statusBar.background', 'editor.background'],
  StatusBarForeground: ['statusBar.foreground', 'foreground', 'editor.foreground'],
  TabActiveBackground: ['tab.activeBackground', 'editor.background'],
  TabActiveForeground: ['tab.activeForeground', 'foreground', 'editor.foreground'],
  TabBackground: ['tab.inactiveBackground', 'editorGroupHeader.tabsBackground', 'editor.background'],
  TabForeground: ['tab.inactiveForeground', 'foreground', 'editor.foreground'],
  TabInactiveBackground: ['tab.inactiveBackground', 'editorGroupHeader.tabsBackground', 'editor.background'],
  TabsBackground: ['editorGroupHeader.tabsBackground', 'editor.background'],
  TerminalBackground: ['terminal.background', 'panel.background', 'editor.background'],
  TerminalForeground: ['terminal.foreground', 'foreground', 'editor.foreground'],
  TextLinkForeground: ['textLink.foreground'],
  TitleBarBackground: ['titleBar.activeBackground', 'sideBar.background', 'editor.background'],
  TitleBarBorderBottomColor: ['titleBar.border', 'titleBar.activeBackground', 'editor.background'],
  TitleBarColor: ['titleBar.activeForeground', 'foreground', 'editor.foreground'],
  TitleBarColorInactive: [
    'titleBar.inactiveForeground',
    'titleBar.activeForeground',
    'foreground',
    'editor.foreground',
  ],
  TitleBarForeground: ['titleBar.activeForeground', 'foreground', 'editor.foreground'],
  TreeItemForeground: ['sideBar.foreground', 'foreground', 'editor.foreground'],
  WidgetBackground: ['editorWidget.background', 'editor.background'],
  WidgetForeground: ['editorWidget.foreground', 'foreground', 'editor.foreground'],
  WorkbenchForeground: ['foreground', 'editor.foreground'],
}

// Lvce Editor's token -> TextMate scopes. The first one that the theme has a rule for wins.
const tokenScopes: Readonly<Record<string, readonly string[]>> = {
  AttributeName: ['entity.other.attribute-name.html', 'entity.other.attribute-name'],
  Class: ['entity.name.type.class', 'entity.name.class', 'entity.name.type'],
  ClassName: ['entity.name.type.class', 'entity.name.class', 'entity.name.type'],
  Comment: ['comment.line', 'comment'],
  CssAtRule: ['keyword.control.at-rule', 'keyword.control'],
  CssPropertyName: ['support.type.property-name.css', 'support.type.property-name', 'support.type'],
  CssPropertyValue: ['support.constant.property-value.css', 'support.constant.property-value', 'support.constant'],
  CssPseudoSelector: ['entity.other.attribute-name.pseudo-class.css', 'entity.other.attribute-name'],
  CssSelector: ['entity.name.tag.css', 'entity.name.tag'],
  CssSelectorClass: ['entity.other.attribute-name.class.css', 'entity.other.attribute-name'],
  CssSelectorId: ['entity.other.attribute-name.id.css', 'entity.other.attribute-name'],
  Function: ['entity.name.function', 'support.function'],
  FunctionName: ['entity.name.function', 'support.function'],
  Heading: ['markup.heading', 'entity.name.section'],
  JsonPropertyName: ['support.type.property-name.json', 'support.type.property-name', 'support.type'],
  JsonPropertyValueString: ['string.quoted.double.json', 'string'],
  Keyword: ['keyword.other', 'keyword'],
  KeywordAsync: ['storage.modifier.async', 'storage.modifier', 'storage'],
  KeywordAwait: ['keyword.control.flow', 'keyword.control', 'keyword'],
  KeywordControl: ['keyword.control', 'keyword'],
  KeywordFunction: ['storage.type.function', 'storage.type', 'storage'],
  KeywordImport: ['keyword.control.import', 'keyword.control', 'keyword'],
  KeywordModifier: ['storage.modifier', 'storage'],
  KeywordNew: ['keyword.operator.new', 'keyword.operator', 'keyword'],
  KeywordOperator: ['keyword.operator', 'keyword'],
  KeywordReturn: ['keyword.control.flow', 'keyword.control', 'keyword'],
  KeywordThis: ['variable.language.this', 'variable.language'],
  LanguageConstant: ['constant.language.boolean', 'constant.language', 'constant'],
  MarkdownLinkName: ['string.other.link.title.markdown', 'string.other.link'],
  MarkdownLinkUrl: ['markup.underline.link', 'string.other.link'],
  Numeric: ['constant.numeric', 'constant'],
  Parameter: ['variable.parameter', 'variable'],
  PropertyName: ['variable.other.property', 'meta.object-literal.key', 'variable'],
  Punctuation: ['punctuation.separator', 'punctuation'],
  PunctuationString: ['punctuation.definition.string', 'string'],
  PunctuationTag: ['punctuation.definition.tag'],
  Regex: ['string.regexp', 'string'],
  String: ['string.quoted.double', 'string'],
  TagName: ['entity.name.tag.html', 'entity.name.tag'],
  Type: ['entity.name.type', 'support.type', 'storage.type'],
  TypePrimitive: ['support.type.primitive', 'support.type', 'storage.type'],
  VariableName: ['variable.other.readwrite', 'variable.other', 'variable'],
  YamlPropertyName: ['entity.name.tag.yaml', 'entity.name.tag'],
  YamlPropertyValueString: ['string.unquoted.plain.out.yaml', 'string'],
}

const getScopes = (scope: string | readonly string[] | undefined): readonly string[] => {
  return [scope ?? []]
    .flat()
    .flatMap((item) => item.split(','))
    .map((item) => item.trim())
    .filter(Boolean)
}

// VS Code's rule: the longest selector that is a prefix of the scope wins, then the later one.
const getTokenColor = (theme: VscodeColorTheme, scope: string): string | undefined => {
  let result: string | undefined
  let length = 0
  for (const rule of theme.tokenColors ?? []) {
    const foreground = rule.settings?.foreground
    for (const selector of foreground ? getScopes(rule.scope) : []) {
      if ((scope === selector || scope.startsWith(`${selector}.`)) && selector.length >= length) {
        result = foreground
        length = selector.length
      }
    }
  }
  return result
}

// A theme that `include`s another one.
export const mergeColorThemes = (base: VscodeColorTheme, theme: VscodeColorTheme): VscodeColorTheme => ({
  ...base,
  ...theme,
  colors: { ...base.colors, ...theme.colors },
  tokenColors: [...(base.tokenColors ?? []), ...(theme.tokenColors ?? [])],
})

export const convertColorTheme = (theme: VscodeColorTheme, type: string): LvceColorTheme => {
  const colors = Object.entries(workbenchColors).flatMap(([name, candidates]) => {
    const value = candidates.map((candidate) => theme.colors?.[candidate]).find(Boolean)
    return value ? [[name, value]] : []
  })
  const text =
    theme.tokenColors?.find((rule) => !rule.scope)?.settings?.foreground ??
    theme.colors?.['editor.foreground'] ??
    theme.colors?.foreground
  const tokenColors = Object.entries(tokenScopes).flatMap(([name, scopes]) => {
    const foreground = scopes.map((scope) => getTokenColor(theme, scope)).find(Boolean) ?? text
    return foreground ? [{ foreground, name }] : []
  })
  return {
    colors: Object.fromEntries(colors),
    tokenColors: text ? [{ foreground: text, name: 'Text' }, ...tokenColors] : tokenColors,
    type,
  }
}
