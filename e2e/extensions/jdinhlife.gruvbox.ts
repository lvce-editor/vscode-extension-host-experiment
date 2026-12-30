import { colors, type ExtensionSuite } from '../ExtensionSuite.ts'

export const suite: ExtensionSuite = {
  id: 'jdinhlife.gruvbox',
  version: '1.29.2',
  sha256: '9961716a5636b6f4c5725bd9c01873dded8c2f667ccb2227e8d11e12dc964d7b',
  tests: [
    colors(
      'colors the editor and the side bar with Gruvbox Dark Medium',
      'Gruvbox Dark Medium',
      {
        '.Main': { 'background-color': '#282828' },
        '.SideBar': { 'background-color': '#282828' },
        '.MainTabSelected': { 'background-color': '#3c3836', color: '#ebdbb2' },
      },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with Gruvbox Dark Medium',
      'Gruvbox Dark Medium',
      {
        '.Token.Comment': { color: '#928374' },
        '.Token.Numeric': { color: '#d3869b' },
        '.Token.String': { color: '#b8bb26' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
    colors(
      'colors the editor and the side bar with Gruvbox Dark Hard',
      'Gruvbox Dark Hard',
      {
        '.Main': { 'background-color': '#1d2021' },
        '.SideBar': { 'background-color': '#1d2021' },
        '.MainTabSelected': { 'background-color': '#3c3836', color: '#ebdbb2' },
      },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with Gruvbox Dark Hard',
      'Gruvbox Dark Hard',
      {
        '.Token.Comment': { color: '#928374' },
        '.Token.Numeric': { color: '#d3869b' },
        '.Token.String': { color: '#b8bb26' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
    colors(
      'colors the editor and the side bar with Gruvbox Dark Soft',
      'Gruvbox Dark Soft',
      {
        '.Main': { 'background-color': '#32302f' },
        '.SideBar': { 'background-color': '#32302f' },
        '.MainTabSelected': { 'background-color': '#3c3836', color: '#ebdbb2' },
      },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with Gruvbox Dark Soft',
      'Gruvbox Dark Soft',
      {
        '.Token.Comment': { color: '#928374' },
        '.Token.Numeric': { color: '#d3869b' },
        '.Token.String': { color: '#b8bb26' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
    colors(
      'colors the editor and the side bar with Gruvbox Light Medium',
      'Gruvbox Light Medium',
      {
        '.Main': { 'background-color': '#fbf1c7' },
        '.SideBar': { 'background-color': '#fbf1c7' },
        '.MainTabSelected': { 'background-color': '#ebdbb2', color: '#3c3836' },
      },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with Gruvbox Light Medium',
      'Gruvbox Light Medium',
      {
        '.Token.Comment': { color: '#928374' },
        '.Token.Numeric': { color: '#8f3f71' },
        '.Token.String': { color: '#79740e' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
    colors(
      'colors the editor and the side bar with Gruvbox Light Hard',
      'Gruvbox Light Hard',
      {
        '.Main': { 'background-color': '#f9f5d7' },
        '.SideBar': { 'background-color': '#f9f5d7' },
        '.MainTabSelected': { 'background-color': '#ebdbb2', color: '#3c3836' },
      },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with Gruvbox Light Hard',
      'Gruvbox Light Hard',
      {
        '.Token.Comment': { color: '#928374' },
        '.Token.Numeric': { color: '#8f3f71' },
        '.Token.String': { color: '#79740e' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
    colors(
      'colors the editor and the side bar with Gruvbox Light Soft',
      'Gruvbox Light Soft',
      {
        '.Main': { 'background-color': '#f2e5bc' },
        '.SideBar': { 'background-color': '#f2e5bc' },
        '.MainTabSelected': { 'background-color': '#ebdbb2', color: '#3c3836' },
      },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with Gruvbox Light Soft',
      'Gruvbox Light Soft',
      {
        '.Token.Comment': { color: '#928374' },
        '.Token.Numeric': { color: '#8f3f71' },
        '.Token.String': { color: '#79740e' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
  ],
}
