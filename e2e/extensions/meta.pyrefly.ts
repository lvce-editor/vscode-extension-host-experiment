import {
  completes,
  defines,
  type ExtensionSuite,
  fixes,
  hovers,
  refers,
  renames,
  reports,
  shows,
} from '../ExtensionSuite.ts'

const add = 'def add(a: int, b: int) -> int:\n    return a + b\n\n\n'

export const suite: ExtensionSuite = {
  id: 'meta.pyrefly',
  version: '1.5.3',
  targetPlatform: 'linux-x64',
  sha256: '005f08270f3a7f28c734b822c804153af6d4df99f9d5c7601ca12f3768ffdb3a',
  tests: [
    reports('undefined.py', 'print(missing)\n', 'Could not find name `missing`'),
    reports('syntax.py', 'def f(:\n    pass\n', 'Expected a parameter'),
    completes('function.py', `${add}ad‸\n`, 'add'),
    completes('method.py', "text = 'a'\ntext.upp‸\n", 'upper'),
    completes('keyword.py', 'lamb‸\n', 'lambda'),
    hovers('hover.py', `${add}ad‸d(1, 2)\n`, 'def add('),
    hovers('class.py', 'class Animal:\n    pass\n\n\nAni‸mal()\n', 'Animal'),
    defines('goes to a function', 'definition.py', `${add}ad‸d(1, 2)\n`, 'def add(a: int, b: int) -> int:'),
    defines('goes to a variable', 'variable.py', "text = 'a'\nprint(te‸xt)\n", "text = 'a'"),
    refers('finds references', 'references.py', `${add}ad‸d(1, 2)\n`, 2),
    renames(
      'renames a function',
      'rename.py',
      `${add}ad‸d(1, 2)\n`,
      'total',
      'def total(a: int, b: int) -> int:\n    return a + b\n\n\ntotal(1, 2)\n',
    ),
    fixes('Inline call to `add`', 'inline.py', `${add}x = ad‸d(1, 2)\n`, `${add}x = (1 + 2)\n`),
    shows('shows its state in the status bar', 'status.py', 'x = 1\n', 'Pyrefly'),
  ],
}
