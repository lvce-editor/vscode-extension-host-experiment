import { colors, type ExtensionSuite } from '../ExtensionSuite.ts'

export const suite: ExtensionSuite = {
  id: 'dracula-theme.theme-dracula',
  version: '2.25.1',
  sha256: 'f4d8c28fc64874b1b959cc90dbd39c84d5d35c9cf203e32b7a758dc9abf5b1cb',
  tests: [
    colors('colors the bars with Dracula Theme', 'Dracula Theme', {
      '.ActivityBar': { 'background-color': '#343746' },
      '.StatusBar': { 'background-color': '#191A21', color: '#F8F8F2' },
      '.TitleBar': { 'background-color': '#21222C' },
    }),
    colors(
      'colors the editor and the side bar with Dracula Theme',
      'Dracula Theme',
      {
        '.Main': { 'background-color': '#282A36' },
        '.SideBar': { 'background-color': '#21222C' },
        '.MainTabSelected': { 'background-color': '#282A36', color: '#F8F8F2' },
      },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with Dracula Theme',
      'Dracula Theme',
      {
        '.Token.Comment': { color: '#6272A4' },
        '.Token.Numeric': { color: '#BD93F9' },
        '.Token.String': { color: '#F1FA8C' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
    colors(
      'colors JSON with Dracula Theme',
      'Dracula Theme',
      {
        '.Token.JsonPropertyName': { color: '#8BE9FD' },
        '.Token.JsonPropertyValueString': { color: '#F1FA8C' },
        '.Token.Numeric': { color: '#BD93F9' },
        '.Token.LanguageConstant': { color: '#BD93F9' },
      },
      { file: 'a.json', text: '{\n  "name": "a",\n  "count": 1,\n  "on": true\n}\n' },
    ),
    colors(
      'colors CSS with Dracula Theme',
      'Dracula Theme',
      { '.Token.Comment': { color: '#6272A4' }, '.Token.CssPropertyName': { color: '#8BE9FD' } },
      { file: 'a.css', text: '/* note */\n.a {\n  color: red;\n}\n' },
    ),
    colors(
      'colors HTML with Dracula Theme',
      'Dracula Theme',
      {
        '.Token.Comment': { color: '#6272A4' },
        '.Token.TagName': { color: '#FF79C6' },
        '.Token.AttributeName': { color: '#50FA7B' },
      },
      { file: 'a.html', text: '<!-- note -->\n<div class="a">b</div>\n' },
    ),
    colors('colors the bars with Dracula Theme Soft', 'Dracula Theme Soft', {
      '.ActivityBar': { 'background-color': '#343746' },
      '.StatusBar': { 'background-color': '#191A21', color: '#f6f6f4' },
      '.TitleBar': { 'background-color': '#262626' },
    }),
    colors(
      'colors the editor and the side bar with Dracula Theme Soft',
      'Dracula Theme Soft',
      {
        '.Main': { 'background-color': '#282A36' },
        '.SideBar': { 'background-color': '#262626' },
        '.MainTabSelected': { 'background-color': '#282A36', color: '#f6f6f4' },
      },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with Dracula Theme Soft',
      'Dracula Theme Soft',
      {
        '.Token.Comment': { color: '#7b7f8b' },
        '.Token.Numeric': { color: '#bf9eee' },
        '.Token.String': { color: '#e7ee98' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
    colors(
      'colors JSON with Dracula Theme Soft',
      'Dracula Theme Soft',
      {
        '.Token.JsonPropertyName': { color: '#97e1f1' },
        '.Token.JsonPropertyValueString': { color: '#e7ee98' },
        '.Token.Numeric': { color: '#bf9eee' },
        '.Token.LanguageConstant': { color: '#bf9eee' },
      },
      { file: 'a.json', text: '{\n  "name": "a",\n  "count": 1,\n  "on": true\n}\n' },
    ),
    colors(
      'colors CSS with Dracula Theme Soft',
      'Dracula Theme Soft',
      { '.Token.Comment': { color: '#7b7f8b' }, '.Token.CssPropertyName': { color: '#97e1f1' } },
      { file: 'a.css', text: '/* note */\n.a {\n  color: red;\n}\n' },
    ),
    colors(
      'colors HTML with Dracula Theme Soft',
      'Dracula Theme Soft',
      {
        '.Token.Comment': { color: '#7b7f8b' },
        '.Token.TagName': { color: '#f286c4' },
        '.Token.AttributeName': { color: '#62e884' },
      },
      { file: 'a.html', text: '<!-- note -->\n<div class="a">b</div>\n' },
    ),
  ],
}
