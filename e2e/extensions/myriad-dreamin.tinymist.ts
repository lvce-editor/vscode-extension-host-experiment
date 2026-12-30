import { completes, defines, type ExtensionSuite, hovers, refers, renames, reports, shows } from '../ExtensionSuite.ts'

const greet = '#let greet(name) = [Hello #name]\n\n'

export const suite: ExtensionSuite = {
  id: 'myriad-dreamin.tinymist',
  version: '0.15.14',
  targetPlatform: 'linux-x64',
  sha256: '4f5a5a0a0d61328bcc7abf2a593743669ae4c0611765c26a353500cae089bdbb',
  tests: [
    reports('unknown.typ', '#missing\n', 'unknown variable: missing'),
    reports('syntax.typ', '#let a = (\n', 'unclosed delimiter'),
    completes('function.typ', `${greet}#gre‸\n`, 'greet'),
    completes('builtin.typ', '#hea‸\n', 'heading.bracket'),
    completes('set.typ', '#set pag‸\n', 'page'),
    hovers('hover.typ', `${greet}#gre‸et("x")\n`, 'let greet('),
    hovers('builtin-hover.typ', '#hea‸ding[a]\n', 'heading'),
    defines('goes to a function', 'definition.typ', `${greet}#gre‸et("x")\n`, '#let greet(name) = [Hello #name]'),
    refers('finds references', 'references.typ', `${greet}#gre‸et("x")\n`, 2),
    renames(
      'renames a function',
      'rename.typ',
      `${greet}#gre‸et("x")\n`,
      'welcome',
      '#let welcome(name) = [Hello #name]\n\n#welcome("x")\n',
    ),
    shows('counts words in the status bar', 'status.typ', 'one two\n', 'Words'),
  ],
}
