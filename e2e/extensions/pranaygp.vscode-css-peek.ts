import { defines, type ExtensionSuite, hovers } from '../ExtensionSuite.ts'

const css = '.alpha { color: red; }\n\n#beta { color: blue; }\n\n.gamma,\n.delta { color: green; }\n'
const files = {
  'more.less': '.lesser { color: red; }\n',
  'other.scss': '.nested {\n  color: red;\n  .inner { color: blue; }\n}\n',
  'style.css': css,
}

export const suite: ExtensionSuite = {
  id: 'pranaygp.vscode-css-peek',
  version: '4.5.1',
  sha256: 'a604e405fa641bb8200c9efe777b52f40969a867030c64937a2e4fdd51eb68af',
  files,
  tests: [
    defines('goes to a class', 'class.html', '<p class="alp‸ha"></p>\n', '.alpha { color: red; }', {
      files,
      targetFile: 'style.css',
    }),
    defines('goes to an id', 'id.html', '<p id="be‸ta"></p>\n', '#beta { color: blue; }', {
      files,
      targetFile: 'style.css',
    }),
    defines(
      'goes to one of several classes',
      'several.html',
      '<p class="alpha del‸ta"></p>\n',
      '.delta { color: green; }',
      { files, targetFile: 'style.css' },
    ),
    defines('goes to a class in SCSS', 'scss.html', '<p class="nes‸ted"></p>\n', '.nested {', {
      files,
      targetFile: 'other.scss',
    }),
    defines('goes to a nested class in SCSS', 'inner.html', '<p class="inn‸er"></p>\n', '  .inner { color: blue; }', {
      files,
      targetFile: 'other.scss',
    }),
    defines('goes to a class in Less', 'less.html', '<p class="les‸ser"></p>\n', '.lesser { color: red; }', {
      files,
      targetFile: 'more.less',
    }),
    defines('goes to a class from PHP', 'class.php', '<p class="alp‸ha"></p>\n', '.alpha { color: red; }', {
      files,
      targetFile: 'style.css',
    }),
    defines(
      'goes to a class from Vue',
      'Class.vue',
      '<template><p class="alp‸ha"></p></template>\n',
      '.alpha { color: red; }',
      { files, targetFile: 'style.css' },
    ),
    hovers('hover.html', '<p class="alp‸ha"></p>\n', '.alpha { color: red; }'),
    hovers('hover-id.html', '<p id="be‸ta"></p>\n', '#beta { color: blue; }'),
    hovers('hover-style.html', '<style>.own { color: red }</style>\n<p class="o‸wn"></p>\n', '.own { color: red }'),
  ],
}
