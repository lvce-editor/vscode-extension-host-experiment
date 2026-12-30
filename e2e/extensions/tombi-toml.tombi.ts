import { accepts, completes, type ExtensionSuite, formats, hovers, reports, shows } from '../ExtensionSuite.ts'

export const suite: ExtensionSuite = {
  id: 'tombi-toml.tombi',
  version: '1.12.2',
  targetPlatform: 'linux-x64',
  sha256: '9712fca9b1d254c08d56ab3f1c1f9283d900a81af9312dd9b17e4c7b25e993c2',
  tests: [
    reports('duplicate.toml', 'a = 1\na = 2\n', 'duplicate key: a'),
    reports('open.toml', 'a = [\n', "expected ']'"),
    reports('value.toml', 'a =\n', 'expected value'),
    accepts('accepts a file without problems', 'clean.toml', 'a = 1\n‸', 'a = 2\n'),
    formats('formats tables', 'table.toml', '[ x ]\na=1\n[x.y]\nb="c"\n', '[x]\na = 1\n\n[x.y]\nb = "c"\n'),
    formats('formats arrays', 'array.toml', 'a=[1,2,\n3]\n', 'a = [1, 2, 3]\n'),
    formats('formats strings', 'string.toml', "a = 'b'\n", 'a = "b"\n'),
    formats('formats inline tables', 'inline.toml', 'a={x=1,y=2}\n', 'a = { x = 1, y = 2 }\n'),
    hovers('integer.toml', 'count = 1‸2\n', 'Integer'),
    hovers('date.toml', 'date = 2020-01-0‸1\n', 'LocalDate'),
    hovers('key.toml', '[a.b]\nc = [1‸]\n', 'a.b.c[0]'),
    completes('value-completion.toml', 'on = ‸\n', '00:00:00.000'),
    shows('shows the TOML version in the status bar', 'status.toml', 'a = 1\n', 'TOML: v1.0.0'),
  ],
}
