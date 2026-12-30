import { type ExtensionSuite, runs } from '../ExtensionSuite.ts'

export const suite: ExtensionSuite = {
  id: 'formulahendry.auto-close-tag',
  version: '0.5.15',
  sha256: 'eee18c2bc3512e4755f596f98d104fcc5003f1d46e4c3cd3c70cbe7583e6bc2f',
  tests: [
    runs('closes a tag in HTML', 'Close Tag', 'div.html', '<div>x‸', '<div>x</div>'),
    runs('closes the innermost tag', 'Close Tag', 'inner.html', '<div><p>x‸', '<div><p>x</p>'),
    runs(
      'closes the outer tag after the inner one',
      'Close Tag',
      'outer.html',
      '<div><p>x</p>‸',
      '<div><p>x</p></div>',
    ),
    runs('ignores void elements', 'Close Tag', 'void.html', '<div><br>x‸', '<div><br>x</div>'),
    runs(
      'ignores tags that close themselves',
      'Close Tag',
      'self.html',
      '<div><img src="a.png" />‸',
      '<div><img src="a.png" /></div>',
    ),
    runs(
      'ignores attributes',
      'Close Tag',
      'attributes.html',
      '<a href="b" class="c">x‸',
      '<a href="b" class="c">x</a>',
    ),
    runs(
      'closes a tag over several lines',
      'Close Tag',
      'lines.html',
      '<ul>\n  <li>a</li>\n‸',
      '<ul>\n  <li>a</li>\n</ul>',
    ),
    runs(
      'closes tags in the middle of a file',
      'Close Tag',
      'middle.html',
      '<b>x‸\n<i>y</i>\n',
      '<b>x</b>\n<i>y</i>\n',
    ),
    runs('closes a tag in XML', 'Close Tag', 'a.xml', '<root><item>x‸', '<root><item>x</item>'),
    runs('closes tags with a namespace', 'Close Tag', 'namespace.xml', '<a:b>x‸', '<a:b>x</a:b>'),
    runs('closes custom elements', 'Close Tag', 'custom.html', '<my-element>x‸', '<my-element>x</my-element>'),
    runs('closes a component in JSX', 'Close Tag', 'a.jsx', 'const a = <Foo>x‸', 'const a = <Foo>x</Foo>'),
  ],
}
