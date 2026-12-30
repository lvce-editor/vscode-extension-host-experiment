import { type ExtensionSuite, runs } from '../ExtensionSuite.ts'

export const suite: ExtensionSuite = {
  id: 'shardulm94.trailing-spaces',
  version: '0.4.4',
  sha256: 'f9b92f97b9883483adaee61d47ae90287a9e84f7edfed4b5d24cf9e88abd57fe',
  tests: [
    runs('deletes trailing spaces', 'Trailing Spaces: Delete', 'spaces.txt', 'a  \nb  \nc‸\n', 'a\nb\nc\n'),
    runs('deletes trailing tabs', 'Trailing Spaces: Delete', 'tabs.txt', 'a\t\nb\t\t\nc‸\n', 'a\nb\nc\n'),
    runs('deletes mixed whitespace', 'Trailing Spaces: Delete', 'mixed.txt', 'a \t \nb‸\n', 'a\nb\n'),
    runs(
      'deletes trailing spaces in JavaScript',
      'Trailing Spaces: Delete',
      'a.js',
      'let a  \nlet b‸\n',
      'let a\nlet b\n',
    ),
    runs(
      'deletes trailing spaces in Markdown',
      'Trailing Spaces: Delete',
      'a.md',
      '# a  \n\ntext‸  \n',
      '# a\n\ntext\n',
    ),
    runs('keeps indentation', 'Trailing Spaces: Delete', 'indent.txt', '  a  \n    b‸\n', '  a\n    b\n'),
    runs('keeps spaces between words', 'Trailing Spaces: Delete', 'words.txt', 'a  b  \nc   d‸\n', 'a  b\nc   d\n'),
    runs('clears lines that have only spaces', 'Trailing Spaces: Delete', 'empty.txt', 'a\n    \nb‸\n', 'a\n\nb\n'),
    runs(
      'keeps lines that have only spaces if the settings say so',
      'Trailing Spaces: Delete',
      'keep.txt',
      'a  \n    \nb‸\n',
      'a\n    \nb\n',
      { settings: { 'trailing-spaces.includeEmptyLines': false } },
    ),
    runs('ignores languages from the settings', 'Trailing Spaces: Delete', 'ignored.md', 'a  \nb‸\n', 'a  \nb\n', {
      settings: { 'trailing-spaces.syntaxIgnore': ['markdown'] },
    }),
    runs(
      'uses the pattern of the settings',
      'Trailing Spaces: Delete',
      'pattern.txt',
      'a  \nb\t\nc‸\n',
      'a\nb\t\nc\n',
      { settings: { 'trailing-spaces.regexp': ' +$' } },
    ),
    runs('deletes trailing spaces at the end of the file', 'Trailing Spaces: Delete', 'end.txt', 'a\nb‸  ', 'a\nb'),
  ],
}
