import { completes, defines, type ExtensionSuite } from '../ExtensionSuite.ts'

export const suite: ExtensionSuite = {
  id: 'ecmel.vscode-html-css',
  version: '2.1.0',
  sha256: '7b1c0b4365eb5dd42345372b027de01d1e46884b04e4cb85db369cb3837ed9cc',
  files: { 'style.css': '.alpha { color: red; }\n#beta { color: blue; }\n.paper { color: red; }\n' },
  settings: { 'css.styleSheets': ['style.css'] },
  tests: [
    completes('class.html', '<p class="alp‸"></p>\n', 'alpha', { result: '<p class="alpha"></p>\n' }),
    completes('single.html', "<p class='alp‸'></p>\n", 'alpha', { result: "<p class='alpha'></p>\n" }),
    completes('id.html', '<p id="be‸"></p>\n', 'beta', { result: '<p id="beta"></p>\n' }),
    completes('second.html', '<p class="alpha pap‸"></p>\n', 'paper', { result: '<p class="alpha paper"></p>\n' }),
    completes('style.html', '<style>.gamma {}</style>\n<p class="gam‸"></p>\n', 'gamma', {
      result: '<style>.gamma {}</style>\n<p class="gamma"></p>\n',
    }),
    completes('style-id.html', '<style>#delta {}</style>\n<p id="del‸"></p>\n', 'delta', {
      result: '<style>#delta {}</style>\n<p id="delta"></p>\n',
    }),
    defines('goes to a class', 'definition.html', '<p class="alp‸ha"></p>\n', '.alpha { color: red; }', {
      files: { 'style.css': '.alpha { color: red; }\n' },
      targetFile: 'style.css',
    }),
    defines('goes to an id', 'definition-id.html', '<p id="be‸ta"></p>\n', '#beta { color: blue; }', {
      files: { 'style.css': '.alpha { color: red; }\n#beta { color: blue; }\n' },
      targetFile: 'style.css',
    }),
    defines(
      'goes to a class of the same file',
      'own.html',
      '<p class="gam‸ma"></p>\n<style>\n.gamma {}\n</style>\n',
      '.gamma {}',
    ),
    completes('more.html', '<p class="sec‸"></p>\n', 'second', {
      files: { 'more.css': '.second { color: red; }\n' },
      name: 'completes classes of several style sheets',
      settings: { 'css.styleSheets': ['style.css', 'more.css'] },
    }),
    completes('Component.vue', '<template><p class="alp‸"></p></template>\n', 'alpha', {
      name: 'completes classes in languages of the settings',
      settings: { 'css.enabledLanguages': ['html', 'vue'], 'css.styleSheets': ['style.css'] },
    }),
  ],
}
