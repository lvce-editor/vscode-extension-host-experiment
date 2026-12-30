import { colors, type ExtensionSuite } from '../ExtensionSuite.ts'

export const suite: ExtensionSuite = {
  id: 'Catppuccin.catppuccin-vsc',
  version: '3.19.0',
  sha256: 'ebf347664837edbe91c9920ff3d14c96d4a28beeec0b95137c76058326329780',
  tests: [
    colors('colors the bars with Catppuccin Mocha', 'Catppuccin Mocha', {
      '.ActivityBar': { 'background-color': '#11111b' },
      '.StatusBar': { 'background-color': '#11111b', color: '#cdd6f4' },
      '.TitleBar': { 'background-color': '#11111b' },
    }),
    colors(
      'colors the editor and the side bar with Catppuccin Mocha',
      'Catppuccin Mocha',
      {
        '.Main': { 'background-color': '#1e1e2e' },
        '.SideBar': { 'background-color': '#181825' },
        '.MainTabSelected': { 'background-color': '#1e1e2e', color: '#cba6f7' },
      },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with Catppuccin Mocha',
      'Catppuccin Mocha',
      {
        '.Token.Comment': { color: '#9399b2' },
        '.Token.Numeric': { color: '#fab387' },
        '.Token.String': { color: '#a6e3a1' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
    colors('colors the bars with Catppuccin Macchiato', 'Catppuccin Macchiato', {
      '.ActivityBar': { 'background-color': '#181926' },
      '.StatusBar': { 'background-color': '#181926', color: '#cad3f5' },
      '.TitleBar': { 'background-color': '#181926' },
    }),
    colors(
      'colors the editor and the side bar with Catppuccin Macchiato',
      'Catppuccin Macchiato',
      {
        '.Main': { 'background-color': '#24273a' },
        '.SideBar': { 'background-color': '#1e2030' },
        '.MainTabSelected': { 'background-color': '#24273a', color: '#c6a0f6' },
      },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with Catppuccin Macchiato',
      'Catppuccin Macchiato',
      {
        '.Token.Comment': { color: '#939ab7' },
        '.Token.Numeric': { color: '#f5a97f' },
        '.Token.String': { color: '#a6da95' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
    colors('colors the bars with Catppuccin Frappé', 'Catppuccin Frappé', {
      '.ActivityBar': { 'background-color': '#232634' },
      '.StatusBar': { 'background-color': '#232634', color: '#c6d0f5' },
      '.TitleBar': { 'background-color': '#232634' },
    }),
    colors(
      'colors the editor and the side bar with Catppuccin Frappé',
      'Catppuccin Frappé',
      {
        '.Main': { 'background-color': '#303446' },
        '.SideBar': { 'background-color': '#292c3c' },
        '.MainTabSelected': { 'background-color': '#303446', color: '#ca9ee6' },
      },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with Catppuccin Frappé',
      'Catppuccin Frappé',
      {
        '.Token.Comment': { color: '#949cbb' },
        '.Token.Numeric': { color: '#ef9f76' },
        '.Token.String': { color: '#a6d189' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
    colors('colors the bars with Catppuccin Latte', 'Catppuccin Latte', {
      '.ActivityBar': { 'background-color': '#dce0e8' },
      '.StatusBar': { 'background-color': '#dce0e8', color: '#4c4f69' },
      '.TitleBar': { 'background-color': '#dce0e8' },
    }),
    colors(
      'colors the editor and the side bar with Catppuccin Latte',
      'Catppuccin Latte',
      {
        '.Main': { 'background-color': '#eff1f5' },
        '.SideBar': { 'background-color': '#e6e9ef' },
        '.MainTabSelected': { 'background-color': '#eff1f5', color: '#8839ef' },
      },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with Catppuccin Latte',
      'Catppuccin Latte',
      {
        '.Token.Comment': { color: '#7c7f93' },
        '.Token.Numeric': { color: '#fe640b' },
        '.Token.String': { color: '#40a02b' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
  ],
}
