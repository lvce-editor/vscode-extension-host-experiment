import { type ExtensionSuite, formats, runs } from '../ExtensionSuite.ts'

export const suite: ExtensionSuite = {
  id: 'lonefy.vscode-JS-CSS-HTML-formatter',
  version: '0.2.3',
  sha256: '12688a8f09ee9e92e7f094508e3b352778f58b6088c504b3abf0e8a0a0624ae1',
  tests: [
    formats('formats JavaScript', 'a.js', 'function  a(){return 1}', 'function a() {\n    return 1\n}'),
    formats(
      'formats conditions in JavaScript',
      'if.js',
      'if(a){a=2}else{b=1}',
      'if (a) {\n    a = 2\n} else {\n    b = 1\n}',
    ),
    formats(
      'formats loops in JavaScript',
      'for.js',
      'for(let i=0;i<3;i++){a(i)}',
      'for (let i = 0; i < 3; i++) {\n    a(i)\n}',
    ),
    formats('formats objects in JavaScript', 'object.js', 'const a={b:1,c:2}', 'const a = {\n    b: 1,\n    c: 2\n}'),
    formats('formats CSS', 'a.css', 'a{color:red}', 'a {\n    color: red\n}'),
    formats(
      'formats several CSS rules',
      'rules.css',
      'a{color:red}b{color:blue;margin:0}',
      'a {\n    color: red\n}\n\nb {\n    color: blue;\n    margin: 0\n}',
    ),
    formats(
      'formats media queries',
      'media.css',
      '@media print{a{color:red}}',
      '@media print {\n    a {\n        color: red\n    }\n}',
    ),
    formats(
      'formats HTML',
      'a.html',
      '<div><p>a</p><ul><li>b</li></ul></div>',
      '<div>\n    <p>a</p>\n    <ul>\n        <li>b</li>\n    </ul>\n</div>',
    ),
    formats(
      'formats scripts in HTML',
      'script.html',
      '<script>if(a){b()}</script>',
      '<script>\n    if (a) {\n        b()\n    }\n</script>',
    ),
    formats(
      'formats styles in HTML',
      'style.html',
      '<style>a{color:red}</style>',
      '<style>\n    a {\n        color: red\n    }\n</style>',
    ),
    formats('formats JSON', 'a.json', '{"a":[1,2]}', '{\n    "a": [1, 2]\n}'),
    formats(
      'formats nested JSON',
      'nested.json',
      '{"a":{"b":1},"c":null}',
      '{\n    "a": {\n        "b": 1\n    },\n    "c": null\n}',
    ),
    runs('formats with its own command', 'Formatter', 'command.js', 'if(a){a=2}‸', 'if (a) {\n    a = 2\n}'),
  ],
}
