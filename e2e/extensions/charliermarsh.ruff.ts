import { accepts, type ExtensionSuite, fixes, formats, reports, runs } from '../ExtensionSuite.ts'

export const suite: ExtensionSuite = {
  id: 'charliermarsh.ruff',
  version: '2026.102.0',
  targetPlatform: 'linux-x64',
  sha256: '126739daf5ab07773a8df09aa20988d4060b1266f8126e9f65740fcf4e489e56',
  tests: [
    reports('unused.py', 'import os\n', '`os` imported but unused'),
    reports('undefined.py', 'print(missing)\n', 'Undefined name `missing`'),
    reports('syntax.py', 'def f(:\n    pass\n', 'Expected a parameter'),
    reports('unused_variable.py', 'def f():\n    x = 1\n', 'Local variable `x` is assigned to but never used'),
    reports('style.py', 'x = 1\nif x == None:\n    pass\n', 'Comparison to `None`', {
      files: { 'ruff.toml': '[lint]\nselect = ["E711"]\n' },
      name: 'reports rules that ruff.toml selects',
    }),
    accepts('accepts a file without problems', 'clean.py', 'x = 1\n‸', 'import os\n'),
    formats('formats expressions', 'expressions.py', 'x  =  [ 1,2 ]\nprint( x )\n', 'x = [1, 2]\nprint(x)\n'),
    formats(
      'formats functions',
      'functions.py',
      'def f( a,b ):\n  return a+b\nprint(f(1,2))\n',
      'def f(a, b):\n    return a + b\n\n\nprint(f(1, 2))\n',
    ),
    formats('uses the settings of ruff.toml', 'quotes.py', 'x = "a"\n', "x = 'a'\n", {
      files: { 'ruff.toml': '[format]\nquote-style = "single"\n' },
    }),
    fixes('Ruff (F401): Remove unused import: `os`', 'fix.py', 'import os‸\n\nx = 1\n', '\nx = 1\n'),
    fixes('Ruff (F401): Disable for this line', 'noqa.py', 'import os‸\n', 'import os  # noqa: F401\n'),
    fixes(
      'Ruff: Organize imports',
      'imports.py',
      'import sys‸\nimport os\n\nprint(os, sys)\n',
      'import os\nimport sys\n\nprint(os, sys)\n',
    ),
    runs(
      'fixes all problems with a command',
      'Ruff: Fix all auto-fixable problems',
      'all.py',
      'import os\nimport sys\n\nx = 1\n',
      '\nx = 1\n',
    ),
    runs(
      'sorts imports with a command',
      'Ruff: Format imports',
      'sort.py',
      'import sys\nimport os\n\nprint(os, sys)\n',
      'import os\nimport sys\n\nprint(os, sys)\n',
    ),
  ],
}
