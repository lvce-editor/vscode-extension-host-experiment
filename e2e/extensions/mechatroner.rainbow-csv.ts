import { type ExtensionSuite, hovers, runs, shows } from '../ExtensionSuite.ts'

export const suite: ExtensionSuite = {
  id: 'mechatroner.rainbow-csv',
  version: '3.24.1',
  sha256: '0ecb7da3fb2a54517cd41fce8e858d6276ea8523bed6fbfd64d5ed281bd7514a',
  tests: [
    hovers('first.tsv', 'name\tage\nan‸n\t1\n', 'Col 1: name'),
    hovers('second.tsv', 'name\tage\nann\t1‸2\n', 'Col 2: age'),
    hovers('header.tsv', 'na‸me\tage\nann\t1\n', 'Col 1'),
    hovers('table.tab', 'name\tage\nan‸n\t1\n', 'Col 1: name'),
    shows('names the column in the status bar', 'column.tsv', 'name\tage\nan‸n\t1\n', 'Col 1: name'),
    shows('offers a query in the status bar', 'query.tsv', 'name\tage\nann\t1‸\n', 'Query'),
    shows('offers a check in the status bar', 'check.tsv', 'name\tage\nann\t1‸\n', 'CSVLint'),
    runs(
      'aligns columns',
      'Rainbow CSV: Align CSV Columns with whitespaces',
      'align.tsv',
      'name\tage\nlonger name\t20‸\n',
      'name       \t age\nlonger name\t  20\n',
    ),
    runs(
      'shrinks columns',
      'Rainbow CSV: Shrink CSV table - trim whitespaces',
      'shrink.tsv',
      'name   \tage\nann    \t1‸\n',
      'name\tage\nann\t1\n',
    ),
    runs(
      'copies a Markdown table',
      'Rainbow CSV: Copy in Markdown table format',
      'copy.tsv',
      'name\tage\nan‸n\t1\n',
      undefined,
      { notification: 'You can now Paste the fragment' },
    ),
  ],
}
