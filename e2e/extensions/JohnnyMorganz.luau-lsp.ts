import { completes, defines, type ExtensionSuite, hovers, refers, renames, reports } from '../ExtensionSuite.ts'

const add = 'local function add(a: number, b: number)\n  return a + b\nend\n\n'

export const suite: ExtensionSuite = {
  id: 'JohnnyMorganz.luau-lsp',
  version: '1.71.0',
  targetPlatform: 'linux-x64',
  sha256: '2d4c0a013c90a65c7083215158aff725847c98a1f59dcfd9ceeff0de090a6d4b',
  // Without Roblox, which needs downloads.
  settings: {
    'luau-lsp.fflags.sync': false,
    'luau-lsp.platform.type': 'standard',
    'luau-lsp.sourcemap.enabled': false,
  },
  tests: [
    reports('unknown.luau', 'print(missing)\n', "Unknown global 'missing'"),
    reports('argument.luau', `--!strict\n${add}add(1, 'b')\n`, "Expected this to be 'number', but got 'string'"),
    reports('syntax.luau', 'local function f(\n', 'SyntaxError'),
    completes('function.luau', `${add}ad‸\n`, 'add'),
    completes('library.luau', 'string.upp‸\n', 'upper'),
    completes('keyword.luau', 'loc‸\n', 'local'),
    hovers('hover.luau', `${add}ad‸d(1, 2)\n`, 'function add(a: number, b: number): number'),
    hovers('variable.luau', "local text = 'a'\nprint(te‸xt)\n", 'string'),
    defines('goes to a function', 'definition.luau', `${add}ad‸d(1, 2)\n`, 'local function add(a: number, b: number)'),
    refers('finds references', 'references.luau', `${add}ad‸d(1, 2)\n`, 2),
    renames(
      'renames a function',
      'rename.luau',
      `${add}ad‸d(1, 2)\n`,
      'total',
      'local function total(a: number, b: number)\n  return a + b\nend\n\ntotal(1, 2)\n',
    ),
    completes('a.lua', 'table.ins‸\n', 'insert'),
  ],
}
