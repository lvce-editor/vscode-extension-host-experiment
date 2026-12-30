import { colors, type ExtensionSuite } from '../ExtensionSuite.ts'

export const suite: ExtensionSuite = {
  id: 'GitHub.github-vscode-theme',
  version: '6.8.0',
  sha256: '38cf1cd5af277bdb3ee07b7f107a7d48c109fd0c3594e6d936c77efc5aa45240',
  tests: [
    colors(
      'colors the editor and the side bar with GitHub Light Default',
      'GitHub Light Default',
      {
        '.Main': { 'background-color': '#ffffff' },
        '.SideBar': { 'background-color': '#f6f8fa' },
        '.MainTabSelected': { 'background-color': '#ffffff', color: '#1f2328' },
      },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with GitHub Light Default',
      'GitHub Light Default',
      {
        '.Token.Comment': { color: '#59636e' },
        '.Token.Numeric': { color: '#0550ae' },
        '.Token.String': { color: '#0a3069' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
    colors(
      'colors the editor and the side bar with GitHub Light High Contrast',
      'GitHub Light High Contrast',
      {
        '.Main': { 'background-color': '#ffffff' },
        '.SideBar': { 'background-color': '#eff2f5' },
        '.MainTabSelected': { 'background-color': '#ffffff', color: '#010409' },
      },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with GitHub Light High Contrast',
      'GitHub Light High Contrast',
      {
        '.Token.Comment': { color: '#59636e' },
        '.Token.Numeric': { color: '#023b95' },
        '.Token.String': { color: '#032563' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
    colors(
      'colors the editor and the side bar with GitHub Light Colorblind (Beta)',
      'GitHub Light Colorblind (Beta)',
      {
        '.Main': { 'background-color': '#ffffff' },
        '.SideBar': { 'background-color': '#f6f8fa' },
        '.MainTabSelected': { 'background-color': '#ffffff', color: '#1f2328' },
      },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with GitHub Light Colorblind (Beta)',
      'GitHub Light Colorblind (Beta)',
      {
        '.Token.Comment': { color: '#59636e' },
        '.Token.Numeric': { color: '#0550ae' },
        '.Token.String': { color: '#0a3069' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
    colors(
      'colors the editor and the side bar with GitHub Dark Default',
      'GitHub Dark Default',
      {
        '.Main': { 'background-color': '#0d1117' },
        '.SideBar': { 'background-color': '#010409' },
        '.MainTabSelected': { 'background-color': '#0d1117', color: '#f0f6fc' },
      },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with GitHub Dark Default',
      'GitHub Dark Default',
      {
        '.Token.Comment': { color: '#9198a1' },
        '.Token.Numeric': { color: '#79c0ff' },
        '.Token.String': { color: '#a5d6ff' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
    colors(
      'colors the editor and the side bar with GitHub Dark High Contrast',
      'GitHub Dark High Contrast',
      {
        '.Main': { 'background-color': '#010409' },
        '.SideBar': { 'background-color': '#010409' },
        '.MainTabSelected': { 'background-color': '#010409', color: '#ffffff' },
      },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with GitHub Dark High Contrast',
      'GitHub Dark High Contrast',
      {
        '.Token.Comment': { color: '#9198a1' },
        '.Token.Numeric': { color: '#91cbff' },
        '.Token.String': { color: '#addcff' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
    colors(
      'colors the editor and the side bar with GitHub Dark Colorblind (Beta)',
      'GitHub Dark Colorblind (Beta)',
      {
        '.Main': { 'background-color': '#0d1117' },
        '.SideBar': { 'background-color': '#010409' },
        '.MainTabSelected': { 'background-color': '#0d1117', color: '#f0f6fc' },
      },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with GitHub Dark Colorblind (Beta)',
      'GitHub Dark Colorblind (Beta)',
      {
        '.Token.Comment': { color: '#9198a1' },
        '.Token.Numeric': { color: '#79c0ff' },
        '.Token.String': { color: '#a5d6ff' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
    colors(
      'colors the editor and the side bar with GitHub Dark Dimmed',
      'GitHub Dark Dimmed',
      {
        '.Main': { 'background-color': '#212830' },
        '.SideBar': { 'background-color': '#151b23' },
        '.MainTabSelected': { 'background-color': '#212830', color: '#d1d7e0' },
      },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with GitHub Dark Dimmed',
      'GitHub Dark Dimmed',
      {
        '.Token.Comment': { color: '#9198a1' },
        '.Token.Numeric': { color: '#6cb6ff' },
        '.Token.String': { color: '#96d0ff' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
    colors(
      'colors the editor and the side bar with GitHub Light',
      'GitHub Light',
      {
        '.Main': { 'background-color': '#fff' },
        '.SideBar': { 'background-color': '#f6f8fa' },
        '.MainTabSelected': { 'background-color': '#fff', color: '#2f363d' },
      },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with GitHub Light',
      'GitHub Light',
      {
        '.Token.Comment': { color: '#6a737d' },
        '.Token.Numeric': { color: '#005cc5' },
        '.Token.String': { color: '#032f62' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
    colors(
      'colors the editor and the side bar with GitHub Dark',
      'GitHub Dark',
      {
        '.Main': { 'background-color': '#24292e' },
        '.SideBar': { 'background-color': '#1f2428' },
        '.MainTabSelected': { 'background-color': '#24292e', color: '#e1e4e8' },
      },
      { file: 'a.txt', text: 'a\n' },
    ),
    colors(
      'colors JavaScript with GitHub Dark',
      'GitHub Dark',
      {
        '.Token.Comment': { color: '#6a737d' },
        '.Token.Numeric': { color: '#79b8ff' },
        '.Token.String': { color: '#9ecbff' },
      },
      { file: 'a.js', text: "// note\nconst count = 1\nconst text = 'a'\n" },
    ),
  ],
}
