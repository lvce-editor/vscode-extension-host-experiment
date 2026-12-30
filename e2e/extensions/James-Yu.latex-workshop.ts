import { completes, type ExtensionSuite, runs, shows } from '../ExtensionSuite.ts'

export const suite: ExtensionSuite = {
  id: 'James-Yu.latex-workshop',
  version: '10.20.1',
  sha256: 'f1ba8a6a2269a03b4fa53770e117bf0249b1f2af8366db2a2b816452915163e9',
  tests: [
    completes('command.tex', '\\documentclass{article}\n\\begin{document}\n\\alp‸\n\\end{document}\n', '\\alpha', {
      result: '\\documentclass{article}\n\\begin{document}\n\\alpha\n\\end{document}\n',
    }),
    completes('environment.tex', '\\begin{enum‸\n', 'enumerate'),
    completes('package.tex', '\\usepackage{amsm‸}\n', 'amsmath', { result: '\\usepackage{amsmath}\n' }),
    completes('class.tex', '\\documentclass{artic‸}\n', 'article', { result: '\\documentclass{article}\n' }),
    completes('section.tex', '\\subsec‸\n', '\\subsection{}'),
    completes('accent.tex', '\\acu‸\n', '\\acute{}'),
    runs(
      'closes the environment',
      'LaTeX Workshop: Close current environment',
      'close.tex',
      '\\begin{center}x‸\n',
      '\\begin{center}x\\end{center}\n',
    ),
    runs(
      'closes the innermost environment',
      'LaTeX Workshop: Close current environment',
      'close-inner.tex',
      '\\begin{center}\\begin{quote}x‸\n',
      '\\begin{center}\\begin{quote}x\\end{quote}\n',
    ),
    runs(
      'surrounds the selection with an environment',
      'LaTeX Workshop: Surround selection with \\begin{}...\\end{}',
      'surround.tex',
      'a «b» c\n',
      'a \n\\begin{}\n  b\n\\end{} c\n',
    ),
    shows('shows its state in the status bar', 'status.tex', '\\documentclass{article}\n', 'LaTeX Workshop'),
  ],
}
