import { colors, type ExtensionSuite } from '../ExtensionSuite.ts'

export const suite: ExtensionSuite = {
  id: 'johnpapa.winteriscoming',
  version: '1.5.0',
  sha256: '0c980aa43c89cf819b8d13d284af798bdb4f4d75f63f7ba2c236f368676dfff0',
  tests: [
    colors(
      'colors the editor and the side bar with Winter is Coming (Dark Blue)',
      'Winter is Coming (Dark Blue)',
      {
        '.Main': { 'background-color': '#011627' },
        '.SideBar': { 'background-color': '#011627' },
        '.MainTabSelected': { 'background-color': '#0b2942', color: '#d2dee7' },
      },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with Winter is Coming (Dark Blue)',
      'Winter is Coming (Dark Blue)',
      {
        '.Token.Comment': { color: '#999999' },
        '.Token.Numeric': { color: '#8dec95' },
        '.Token.String': { color: '#bcf0c0' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
    colors(
      'colors the editor and the side bar with Winter is Coming (Dark Blue - No Italics)',
      'Winter is Coming (Dark Blue - No Italics)',
      {
        '.Main': { 'background-color': '#011627' },
        '.SideBar': { 'background-color': '#011627' },
        '.MainTabSelected': { 'background-color': '#0b2942', color: '#d2dee7' },
      },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with Winter is Coming (Dark Blue - No Italics)',
      'Winter is Coming (Dark Blue - No Italics)',
      {
        '.Token.Comment': { color: '#999999' },
        '.Token.Numeric': { color: '#8dec95' },
        '.Token.String': { color: '#d3eed6' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
    colors(
      'colors the editor and the side bar with Winter is Coming (Light)',
      'Winter is Coming (Light)',
      { '.Main': { 'background-color': '#FFFFFF' }, '.SideBar': { 'background-color': '#F3F3F3' } },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with Winter is Coming (Light)',
      'Winter is Coming (Light)',
      {
        '.Token.Comment': { color: '#357b42' },
        '.Token.Numeric': { color: '#174781' },
        '.Token.String': { color: '#a44185' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
    colors(
      'colors the editor and the side bar with Winter is Coming (Light - No Italics)',
      'Winter is Coming (Light - No Italics)',
      { '.Main': { 'background-color': '#FFFFFF' }, '.SideBar': { 'background-color': '#F3F3F3' } },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with Winter is Coming (Light - No Italics)',
      'Winter is Coming (Light - No Italics)',
      {
        '.Token.Comment': { color: '#357b42' },
        '.Token.Numeric': { color: '#174781' },
        '.Token.String': { color: '#a44185' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
    colors(
      'colors the editor and the side bar with Winter is Coming (Dark Black)',
      'Winter is Coming (Dark Black)',
      {
        '.Main': { 'background-color': '#282822' },
        '.SideBar': { 'background-color': '#282822' },
        '.MainTabSelected': { 'background-color': '#0b2942', color: '#d2dee7' },
      },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with Winter is Coming (Dark Black)',
      'Winter is Coming (Dark Black)',
      {
        '.Token.Comment': { color: '#999999' },
        '.Token.Numeric': { color: '#8dec95' },
        '.Token.String': { color: '#bcf0c0' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
    colors(
      'colors the editor and the side bar with Winter is Coming (Dark Black - No Italics)',
      'Winter is Coming (Dark Black - No Italics)',
      {
        '.Main': { 'background-color': '#282822' },
        '.SideBar': { 'background-color': '#282822' },
        '.MainTabSelected': { 'background-color': '#0b2942', color: '#d2dee7' },
      },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with Winter is Coming (Dark Black - No Italics)',
      'Winter is Coming (Dark Black - No Italics)',
      {
        '.Token.Comment': { color: '#999999' },
        '.Token.Numeric': { color: '#8dec95' },
        '.Token.String': { color: '#bcf0c0' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
  ],
}
