import { completes, defines, type ExtensionSuite, hovers, refers, renames, reports } from '../ExtensionSuite.ts'

const add = 'def add(a: int, b: int) -> int:\n    return a + b\n\n\n'

export const suite: ExtensionSuite = {
  id: 'astral-sh.ty',
  version: '2026.136.0',
  targetPlatform: 'linux-x64',
  sha256: 'a7c6744ade0fcd048ff15133e9e2c49ff2cf15a560537e6ace091e77c2adaf33',
  tests: [
    reports('argument.py', `${add}add(1, 'b')\n`, 'Expected `int`, found `Literal["b"]`'),
    reports('undefined.py', 'print(missing)\n', 'Name `missing` used when not defined'),
    reports('import.py', 'import missing_module\n', 'Cannot resolve imported module `missing_module`'),
    reports('return.py', "def f() -> int:\n    return 'a'\n", 'Return type does not match returned value'),
    reports('attribute.py', "'a'.missing\n", 'no attribute `missing`'),
    completes('function.py', `${add}ad‸\n`, 'add'),
    completes('method.py', "text = 'a'\ntext.upp‸\n", 'upper'),
    hovers('hover.py', `${add}ad‸d(1, 2)\n`, 'def add('),
    hovers('variable.py', "text = 'a'\nprint(te‸xt)\n", 'Literal["a"]'),
    defines('goes to a function', 'definition.py', `${add}ad‸d(1, 2)\n`, 'def add(a: int, b: int) -> int:'),
    refers('finds references', 'references.py', `${add}ad‸d(1, 2)\n`, 2),
    renames(
      'renames a function',
      'rename.py',
      `${add}ad‸d(1, 2)\n`,
      'total',
      'def total(a: int, b: int) -> int:\n    return a + b\n\n\ntotal(1, 2)\n',
    ),
  ],
}
