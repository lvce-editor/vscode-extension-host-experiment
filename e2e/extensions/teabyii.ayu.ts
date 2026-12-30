import { colors, type ExtensionSuite } from '../ExtensionSuite.ts'

export const suite: ExtensionSuite = {
  id: 'teabyii.ayu',
  version: '1.6.0',
  sha256: 'd4f31659bdb31deb6c877709cff0d7446da0c4bb1e934696cb70496aabe78e3e',
  tests: [
    colors(
      'colors the editor and the side bar with Ayu Light',
      'Ayu Light Bordered',
      {
        '.Main': { 'background-color': '#fcfcfc' },
        '.SideBar': { 'background-color': '#f8f9fa' },
        '.MainTabSelected': { 'background-color': '#fcfcfc', color: '#020a12a3' },
      },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with Ayu Light',
      'Ayu Light Bordered',
      {
        '.Token.Comment': { color: '#adaeb1' },
        '.Token.Numeric': { color: '#a37acc' },
        '.Token.String': { color: '#86b300' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
    colors(
      'colors the editor and the side bar with Ayu Mirage',
      'Ayu Mirage Bordered',
      {
        '.Main': { 'background-color': '#242936' },
        '.SideBar': { 'background-color': '#1f2430' },
        '.MainTabSelected': { 'background-color': '#242936', color: '#fefaecc4' },
      },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with Ayu Mirage',
      'Ayu Mirage Bordered',
      {
        '.Token.Comment': { color: '#6e7c8f' },
        '.Token.Numeric': { color: '#dfbfff' },
        '.Token.String': { color: '#d5ff80' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
    colors(
      'colors the editor and the side bar with Ayu Dark',
      'Ayu Dark Bordered',
      {
        '.Main': { 'background-color': '#10141c' },
        '.SideBar': { 'background-color': '#0d1017' },
        '.MainTabSelected': { 'background-color': '#10141c', color: '#fcf8ecbd' },
      },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with Ayu Dark',
      'Ayu Dark Bordered',
      {
        '.Token.Comment': { color: '#5a6673' },
        '.Token.Numeric': { color: '#d2a6ff' },
        '.Token.String': { color: '#aad94c' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
    colors(
      'colors the editor and the side bar with Ayu Light Unbordered',
      'Ayu Light',
      {
        '.Main': { 'background-color': '#f8f9fa' },
        '.SideBar': { 'background-color': '#f8f9fa' },
        '.MainTabSelected': { 'background-color': '#f8f9fa', color: '#020a12a3' },
      },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with Ayu Light Unbordered',
      'Ayu Light',
      {
        '.Token.Comment': { color: '#adaeb1' },
        '.Token.Numeric': { color: '#a37acc' },
        '.Token.String': { color: '#86b300' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
    colors(
      'colors the editor and the side bar with Ayu Mirage Unbordered',
      'Ayu Mirage',
      {
        '.Main': { 'background-color': '#1f2430' },
        '.SideBar': { 'background-color': '#1f2430' },
        '.MainTabSelected': { 'background-color': '#1f2430', color: '#fefaecc4' },
      },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with Ayu Mirage Unbordered',
      'Ayu Mirage',
      {
        '.Token.Comment': { color: '#6e7c8f' },
        '.Token.Numeric': { color: '#dfbfff' },
        '.Token.String': { color: '#d5ff80' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
    colors(
      'colors the editor and the side bar with Ayu Dark Unbordered',
      'Ayu Dark',
      {
        '.Main': { 'background-color': '#0d1017' },
        '.SideBar': { 'background-color': '#0d1017' },
        '.MainTabSelected': { 'background-color': '#0d1017', color: '#fcf8ecbd' },
      },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with Ayu Dark Unbordered',
      'Ayu Dark',
      {
        '.Token.Comment': { color: '#5a6673' },
        '.Token.Numeric': { color: '#d2a6ff' },
        '.Token.String': { color: '#aad94c' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
  ],
}
