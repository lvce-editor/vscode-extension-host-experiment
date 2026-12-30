import { colors, type ExtensionSuite } from '../ExtensionSuite.ts'

export const suite: ExtensionSuite = {
  id: 'enkia.tokyo-night',
  version: '1.1.2',
  sha256: '79aaf590d5ad65ef1aac809b0e1981aa72e4992bf6a4e54bf9087e70f8aad264',
  tests: [
    colors('colors the bars with Tokyo Night', 'Tokyo Night', {
      '.ActivityBar': { 'background-color': '#16161e' },
      '.StatusBar': { 'background-color': '#16161e', color: '#787c99' },
      '.TitleBar': { 'background-color': '#16161e' },
    }),
    colors(
      'colors the editor and the side bar with Tokyo Night',
      'Tokyo Night',
      {
        '.Main': { 'background-color': '#1a1b26' },
        '.SideBar': { 'background-color': '#16161e' },
        '.MainTabSelected': { 'background-color': '#16161e', color: '#a9b1d6' },
      },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with Tokyo Night',
      'Tokyo Night',
      {
        '.Token.Comment': { color: '#51597d' },
        '.Token.Numeric': { color: '#ff9e64' },
        '.Token.String': { color: '#9ece6a' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
    colors(
      'colors JSON with Tokyo Night',
      'Tokyo Night',
      {
        '.Token.JsonPropertyName': { color: '#0db9d7' },
        '.Token.JsonPropertyValueString': { color: '#9ece6a' },
        '.Token.Numeric': { color: '#ff9e64' },
        '.Token.LanguageConstant': { color: '#ff9e64' },
      },
      { file: 'a.json', text: '{\n  "name": "a",\n  "count": 1,\n  "on": true\n}\n' },
    ),
    colors('colors the bars with Tokyo Night Storm', 'Tokyo Night Storm', {
      '.ActivityBar': { 'background-color': '#1f2335' },
      '.StatusBar': { 'background-color': '#1f2335', color: '#8089b3' },
      '.TitleBar': { 'background-color': '#1f2335' },
    }),
    colors(
      'colors the editor and the side bar with Tokyo Night Storm',
      'Tokyo Night Storm',
      {
        '.Main': { 'background-color': '#24283b' },
        '.SideBar': { 'background-color': '#1f2335' },
        '.MainTabSelected': { 'background-color': '#1f2335', color: '#a9b1d6' },
      },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with Tokyo Night Storm',
      'Tokyo Night Storm',
      {
        '.Token.Comment': { color: '#5f6996' },
        '.Token.Numeric': { color: '#ff9e64' },
        '.Token.String': { color: '#9ece6a' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
    colors(
      'colors JSON with Tokyo Night Storm',
      'Tokyo Night Storm',
      {
        '.Token.JsonPropertyName': { color: '#2ac3de' },
        '.Token.JsonPropertyValueString': { color: '#9ece6a' },
        '.Token.Numeric': { color: '#ff9e64' },
        '.Token.LanguageConstant': { color: '#ff9e64' },
      },
      { file: 'a.json', text: '{\n  "name": "a",\n  "count": 1,\n  "on": true\n}\n' },
    ),
    colors('colors the bars with Tokyo Night Light', 'Tokyo Night Light', {
      '.ActivityBar': { 'background-color': '#d6d8df' },
      '.StatusBar': { 'background-color': '#d6d8df', color: '#363c4d' },
      '.TitleBar': { 'background-color': '#d6d8df' },
    }),
    colors(
      'colors the editor and the side bar with Tokyo Night Light',
      'Tokyo Night Light',
      {
        '.Main': { 'background-color': '#e6e7ed' },
        '.SideBar': { 'background-color': '#d6d8df' },
        '.MainTabSelected': { 'background-color': '#dadce3', color: '#363c4d' },
      },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with Tokyo Night Light',
      'Tokyo Night Light',
      {
        '.Token.Comment': { color: '#888b94' },
        '.Token.Numeric': { color: '#965027' },
        '.Token.String': { color: '#385f0d' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
    colors(
      'colors JSON with Tokyo Night Light',
      'Tokyo Night Light',
      {
        '.Token.JsonPropertyName': { color: '#006c86' },
        '.Token.JsonPropertyValueString': { color: '#385f0d' },
        '.Token.Numeric': { color: '#965027' },
        '.Token.LanguageConstant': { color: '#965027' },
      },
      { file: 'a.json', text: '{\n  "name": "a",\n  "count": 1,\n  "on": true\n}\n' },
    ),
  ],
}
