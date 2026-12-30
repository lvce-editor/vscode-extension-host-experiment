import { type ExtensionSuite, formats, runs } from '../ExtensionSuite.ts'

export const suite: ExtensionSuite = {
  id: 'DotJoshJohnson.xml',
  version: '2.5.1',
  sha256: 'e05ebe6348345d4799cca3ad3858d9345eb4e64f7d64e92762247029ddc34cca',
  tests: [
    runs(
      'formats with its command',
      'XML Tools: Format as XML',
      'command.xml',
      '<a><b>1</b><c x="1"/></a>‸',
      '<a>\n  <b>1</b>\n  <c x="1"/>\n</a>',
    ),
    formats('formats elements', 'elements.xml', '<a><b>1</b><c x="1"/></a>', '<a>\n  <b>1</b>\n  <c x="1"/>\n</a>'),
    formats(
      'formats nested elements',
      'nested.xml',
      '<a><b><c>1</c></b></a>',
      '<a>\n  <b>\n    <c>1</c>\n  </b>\n</a>',
    ),
    formats(
      'keeps the declaration',
      'declaration.xml',
      '<?xml version="1.0"?><a><b/></a>',
      '<?xml version="1.0"?>\n<a>\n  <b/>\n</a>',
    ),
    formats('keeps CDATA', 'cdata.xml', '<a><b><![CDATA[<x>]]></b></a>', '<a>\n  <b><![CDATA[<x>]]></b>\n</a>'),
    formats(
      'splits attributes',
      'attributes.xml',
      '<a><b x="1" y="2">1</b></a>',
      '<a>\n  <b x="1"\n    y="2">1</b>\n</a>',
      { settings: { 'xmlTools.splitAttributesOnFormat': true } },
    ),
    runs('minifies elements', 'XML Tools: Minify XML', 'minify.xml', '<a>\n  <b>1</b>\n</a>‸', '<a><b>1</b></a>'),
    runs(
      'minifies nested elements',
      'XML Tools: Minify XML',
      'minify-nested.xml',
      '<a>\n  <b>\n    <c x="1"/>\n  </b>\n</a>‸',
      '<a><b><c x="1"/></b></a>',
    ),
    runs(
      'keeps comments while minifying',
      'XML Tools: Minify XML',
      'minify-comment.xml',
      '<a>\n  <!-- note -->\n  <b/>\n</a>‸',
      '<a><!-- note --><b/></a>',
    ),
    runs('converts text to XML', 'XML Tools: Convert text to XML (&lt;&gt; -> <>)', 'text.txt', '«&lt;a&gt;»', '<a>'),
    runs(
      'converts text with an element to XML',
      'XML Tools: Convert text to XML (&lt;&gt; -> <>)',
      'element.txt',
      '«&lt;a&gt;1&lt;/a&gt;»\n',
      '<a>1</a>\n',
    ),
  ],
}
