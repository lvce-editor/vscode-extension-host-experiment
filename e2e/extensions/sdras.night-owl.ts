import { colors, type ExtensionSuite } from '../ExtensionSuite.ts'

export const suite: ExtensionSuite = {
  id: 'sdras.night-owl',
  version: '2.1.1',
  sha256: '5ddeaad8d4afedbd1d6d514ed3641c92963270db558119401de5e1cc6f3bc1e3',
  tests: [
    colors('colors the bars with Night Owl', 'Night Owl', {
      '.ActivityBar': { 'background-color': '#011627' },
      '.StatusBar': { 'background-color': '#011627', color: '#5f7e97' },
      '.TitleBar': { 'background-color': '#011627' },
    }),
    colors(
      'colors the editor and the side bar with Night Owl',
      'Night Owl',
      {
        '.Main': { 'background-color': '#011627' },
        '.SideBar': { 'background-color': '#011627' },
        '.MainTabSelected': { 'background-color': '#0b2942', color: '#d2dee7' },
      },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with Night Owl',
      'Night Owl',
      {
        '.Token.Comment': { color: '#637777' },
        '.Token.Numeric': { color: '#F78C6C' },
        '.Token.String': { color: '#ecc48d' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
    colors('colors the bars with Night Owl (No Italics)', 'Night Owl (No Italics)', {
      '.ActivityBar': { 'background-color': '#011627' },
      '.StatusBar': { 'background-color': '#011627', color: '#5f7e97' },
      '.TitleBar': { 'background-color': '#011627' },
    }),
    colors(
      'colors the editor and the side bar with Night Owl (No Italics)',
      'Night Owl (No Italics)',
      {
        '.Main': { 'background-color': '#011627' },
        '.SideBar': { 'background-color': '#011627' },
        '.MainTabSelected': { 'background-color': '#0b2942', color: '#d2dee7' },
      },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with Night Owl (No Italics)',
      'Night Owl (No Italics)',
      {
        '.Token.Comment': { color: '#637777' },
        '.Token.Numeric': { color: '#F78C6C' },
        '.Token.String': { color: '#ecc48d' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
    colors('colors the bars with Night Owl Light', 'Night Owl Light', {
      '.ActivityBar': { 'background-color': '#F0F0F0' },
      '.StatusBar': { 'background-color': '#F0F0F0', color: '#403f53' },
      '.TitleBar': { 'background-color': '#F0F0F0' },
    }),
    colors(
      'colors the editor and the side bar with Night Owl Light',
      'Night Owl Light',
      {
        '.Main': { 'background-color': '#FBFBFB' },
        '.SideBar': { 'background-color': '#F0F0F0' },
        '.MainTabSelected': { 'background-color': '#F6F6F6', color: '#403f53' },
      },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with Night Owl Light',
      'Night Owl Light',
      {
        '.Token.Comment': { color: '#989fb1' },
        '.Token.Numeric': { color: '#aa0982' },
        '.Token.String': { color: '#c96765' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
    colors('colors the bars with Night Owl Light (No Italics)', 'Night Owl Light (No Italics)', {
      '.ActivityBar': { 'background-color': '#F0F0F0' },
      '.StatusBar': { 'background-color': '#F0F0F0', color: '#403f53' },
      '.TitleBar': { 'background-color': '#F0F0F0' },
    }),
    colors(
      'colors the editor and the side bar with Night Owl Light (No Italics)',
      'Night Owl Light (No Italics)',
      {
        '.Main': { 'background-color': '#FBFBFB' },
        '.SideBar': { 'background-color': '#F0F0F0' },
        '.MainTabSelected': { 'background-color': '#F6F6F6', color: '#403f53' },
      },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with Night Owl Light (No Italics)',
      'Night Owl Light (No Italics)',
      {
        '.Token.Comment': { color: '#989fb1' },
        '.Token.Numeric': { color: '#aa0982' },
        '.Token.String': { color: '#c96765' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
  ],
}
