import { accepts, type ExtensionSuite, fixes, formats, reports, shows } from '../ExtensionSuite.ts'

export const suite: ExtensionSuite = {
  id: 'rvben.rumdl',
  version: '0.2.6',
  targetPlatform: 'linux-x64',
  sha256: '8fd209028d109f1137690e8a2e35831dbb91abd228c242608570263c00289b38',
  tests: [
    reports('levels.md', '# A\n\n### B\n', 'Expected heading level 2, but found heading level 3'),
    reports('blanks.md', '# A\n\n\n\nb\n', 'Multiple consecutive blank lines'),
    reports('heading.md', '# A\n\n## B\ntext\n', 'Expected 1 blank line below heading'),
    reports('list.md', '# A\n\ntext\n* b\n', 'List should be preceded by blank line'),
    reports('spaces.md', '# A\n\ntext \n', 'railing space'),
    reports('url.md', '# A\n\nhttp://localhost/a\n', 'URL'),
    accepts('accepts a file without problems', 'clean.md', '# A\n\ntext\n‸', '\n\n\nb\n'),
    formats('fixes headings', 'levels-format.md', '# A\n\n### B\n', '# A\n\n## B\n'),
    formats('fixes blank lines', 'blanks-format.md', '# A\n\n\n\nb\n', '# A\n\nb\n'),
    formats('fixes lists', 'list-format.md', '# A\ntext\n* b\n* c\n', '# A\n\ntext\n\n* b\n* c\n'),
    fixes('Fix: Expected heading level 2, but found heading level 3', 'fix.md', '# A\n\n### ‸B\n', '# A\n\n## B\n'),
    fixes(
      'Ignore heading-increment (MD001) for this line',
      'ignore.md',
      '# A\n\n### ‸B\n',
      '# A\n\n### B <!-- rumdl-disable-line heading-increment -->\n',
    ),
    shows('counts issues in the status bar', 'status.md', '# A\n\n### B\n', 'rumdl: 1 issue'),
  ],
}
