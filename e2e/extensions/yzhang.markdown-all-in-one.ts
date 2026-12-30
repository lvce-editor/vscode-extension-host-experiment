import { completes, type ExtensionSuite, formats, runs } from '../ExtensionSuite.ts'

export const suite: ExtensionSuite = {
  id: 'yzhang.markdown-all-in-one',
  version: '3.6.2',
  sha256: '75037cc2e0f940ead6cb2db25c5e6f139031885f7dc07d56abe1e0bc0781dd1a',
  tests: [
    runs('makes a selection bold', 'Markdown All in One: Toggle Bold', 'bold.md', 'a «word» b\n', 'a **word** b\n'),
    runs('removes bold', 'Markdown All in One: Toggle Bold', 'plain.md', 'a «**word**» b\n', 'a word b\n'),
    runs('makes a selection italic', 'Markdown All in One: Toggle Italic', 'italic.md', 'a «word» b\n', 'a *word* b\n'),
    runs(
      'strikes a selection through',
      'Markdown All in One: Toggle Strikethrough',
      'strike.md',
      'a «word» b\n',
      'a ~~word~~ b\n',
    ),
    runs(
      'turns a selection into code',
      'Markdown All in One: Toggle code span',
      'code.md',
      'a «word» b\n',
      'a `word` b\n',
    ),
    runs('turns a line into a list item', 'Markdown All in One: Toggle list', 'list.md', 'it‸em\n', '- item\n'),
    runs('checks a task', 'Markdown All in One: Toggle TaskList', 'check.md', '- [ ] it‸em\n', '- [x] item\n'),
    runs('unchecks a task', 'Markdown All in One: Toggle TaskList', 'uncheck.md', '- [x] it‸em\n', '- [ ] item\n'),
    runs(
      'creates a table of contents',
      'Markdown All in One: Create Table of Contents',
      'toc.md',
      '# One\n\n‸\n\n## Two\n',
      '# One\n\n- [One](#one)\n  - [Two](#two)\n\n\n## Two\n',
    ),
    runs(
      'adds section numbers',
      'Markdown All in One: Add/Update section numbers',
      'numbers.md',
      '# One‸\n\n## Two\n\n## Three\n',
      '# 1. One\n\n## 1.1. Two\n\n## 1.2. Three\n',
    ),
    runs(
      'removes section numbers',
      'Markdown All in One: Remove section numbers',
      'no-numbers.md',
      '# 1. One‸\n\n## 1.1. Two\n',
      '# One\n\n## Two\n',
    ),
    formats(
      'aligns tables',
      'table.md',
      '|a|b|\n|-|-|\n|long cell|c|\n',
      '| a         | b   |\n| --------- | --- |\n| long cell | c   |\n',
    ),
    completes('links.md', '[foo]: http://localhost\n\n[x][‸]\n', 'foo', {
      result: '[foo]: http://localhost\n\n[x][foo]\n',
    }),
  ],
}
