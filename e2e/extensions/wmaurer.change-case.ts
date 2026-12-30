import { type ExtensionSuite, runs } from '../ExtensionSuite.ts'

export const suite: ExtensionSuite = {
  id: 'wmaurer.change-case',
  version: '1.0.0',
  sha256: '203d4530ee6af10846c369eb1e44fc1b5cc4c1124164ed679571b36611d49ce3',
  tests: [
    runs('changes to camel case', 'Change Case camel', 'camel.txt', '«foo bar baz»\n', 'fooBarBaz\n'),
    runs('changes to constant case', 'Change Case constant', 'constant.txt', '«foo bar baz»\n', 'FOO_BAR_BAZ\n'),
    runs('changes to dot case', 'Change Case dot', 'dot.txt', '«foo bar baz»\n', 'foo.bar.baz\n'),
    runs('changes to kebab case', 'Change Case kebab', 'kebab.txt', '«fooBarBaz»\n', 'foo-bar-baz\n'),
    runs('changes to lower case', 'Change Case lower', 'lower.txt', '«FOO Bar»\n', 'foo bar\n'),
    runs('changes to lower first', 'Change Case lowerFirst', 'lower-first.txt', '«FOO»\n', 'fOO\n'),
    runs('changes to no case', 'Change Case no', 'no.txt', '«fooBarBaz»\n', 'foo bar baz\n'),
    runs('changes to param case', 'Change Case param', 'param.txt', '«fooBarBaz»\n', 'foo-bar-baz\n'),
    runs('changes to pascal case', 'Change Case pascal', 'pascal.txt', '«foo bar baz»\n', 'FooBarBaz\n'),
    runs('changes to path case', 'Change Case path', 'path.txt', '«foo bar baz»\n', 'foo/bar/baz\n'),
    runs('changes to sentence case', 'Change Case sentence', 'sentence.txt', '«fooBarBaz»\n', 'Foo bar baz\n'),
    runs('changes to snake case', 'Change Case snake', 'snake.txt', '«fooBarBaz»\n', 'foo_bar_baz\n'),
    runs('swaps the case', 'Change Case swap', 'swap.txt', '«Foo»\n', 'fOO\n'),
    runs('changes to title case', 'Change Case title', 'title.txt', '«foo bar baz»\n', 'Foo Bar Baz\n'),
    runs('changes to upper case', 'Change Case upper', 'upper.txt', '«foo bar»\n', 'FOO BAR\n'),
    runs('asks for the case', 'Change Case Commands', 'pick.txt', '«foo bar»\n', 'fooBar\n', { answers: ['camel'] }),
  ],
}
