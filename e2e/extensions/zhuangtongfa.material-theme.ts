import { colors, type ExtensionSuite } from '../ExtensionSuite.ts'

export const suite: ExtensionSuite = {
  id: 'zhuangtongfa.material-theme',
  version: '3.20.7',
  sha256: '7d672be680049324c68b333065b370ecc001d0df0d233eba2b80fb301cdfbf05',
  tests: [
    colors(
      'colors the editor and the side bar with One Dark Pro',
      'One Dark Pro',
      {
        '.Main': { 'background-color': '#282c34' },
        '.SideBar': { 'background-color': '#21252b' },
        '.MainTabSelected': { 'background-color': '#282c34', color: '#dcdcdc' },
      },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with One Dark Pro',
      'One Dark Pro',
      {
        '.Token.Comment': { color: '#7f848e' },
        '.Token.Numeric': { color: '#d19a66' },
        '.Token.String': { color: '#98c379' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
    colors(
      'colors the editor and the side bar with One Dark Pro Flat',
      'One Dark Pro Flat',
      {
        '.Main': { 'background-color': '#282c34' },
        '.SideBar': { 'background-color': '#282c34' },
        '.MainTabSelected': { 'background-color': '#282c34', color: '#dcdcdc' },
      },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with One Dark Pro Flat',
      'One Dark Pro Flat',
      {
        '.Token.Comment': { color: '#7f848e' },
        '.Token.Numeric': { color: '#d19a66' },
        '.Token.String': { color: '#98c379' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
    colors(
      'colors the editor and the side bar with One Dark Pro Darker',
      'One Dark Pro Darker',
      {
        '.Main': { 'background-color': '#23272e' },
        '.SideBar': { 'background-color': '#1e2227' },
        '.MainTabSelected': { 'background-color': '#23272e', color: '#dcdcdc' },
      },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with One Dark Pro Darker',
      'One Dark Pro Darker',
      {
        '.Token.Comment': { color: '#7f848e' },
        '.Token.Numeric': { color: '#d19a66' },
        '.Token.String': { color: '#98c379' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
    colors(
      'colors the editor and the side bar with One Dark Pro Mix',
      'One Dark Pro Mix',
      {
        '.Main': { 'background-color': '#282c34' },
        '.SideBar': { 'background-color': '#21252b' },
        '.MainTabSelected': { 'background-color': '#282c34', color: '#dcdcdc' },
      },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with One Dark Pro Mix',
      'One Dark Pro Mix',
      {
        '.Token.Comment': { color: '#7f848e' },
        '.Token.Numeric': { color: '#d19a66' },
        '.Token.String': { color: '#98c379' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
    colors(
      'colors the editor and the side bar with One Dark Pro Night Flat',
      'One Dark Pro Night Flat',
      {
        '.Main': { 'background-color': '#16191d' },
        '.SideBar': { 'background-color': '#16191d' },
        '.MainTabSelected': { 'background-color': '#23272e', color: '#dcdcdc' },
      },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with One Dark Pro Night Flat',
      'One Dark Pro Night Flat',
      {
        '.Token.Comment': { color: '#7f848e' },
        '.Token.Numeric': { color: '#d19a66' },
        '.Token.String': { color: '#98c379' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
  ],
}
