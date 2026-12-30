import { completes, type ExtensionSuite, shows } from '../ExtensionSuite.ts'

export const suite: ExtensionSuite = {
  id: 'Zignd.html-css-class-completion',
  version: '1.20.0',
  sha256: '6684f143859ff59143caffc2ea24afdeaea2816d2b702668810131e5d2badf9e',
  files: {
    'style.css': '.alpha { color: red; }\n.alpine:hover { color: red; }\n@media print { .paper { color: red; } }\n',
  },
  tests: [
    completes('double.html', '<p class="alph‸"></p>\n', 'alpha', { result: '<p class="alpha"></p>\n' }),
    completes('single.html', "<p class='alph‸'></p>\n", 'alpha', { result: "<p class='alpha'></p>\n" }),
    completes('second.html', '<p class="alpha pap‸"></p>\n', 'paper', { result: '<p class="alpha paper"></p>\n' }),
    completes('pseudo.html', '<p class="alpi‸"></p>\n', 'alpine', { result: '<p class="alpine"></p>\n' }),
    completes('inline.html', '<style>.inline {}</style><p class="inl‸"></p>\n', 'inline', {
      result: '<style>.inline {}</style><p class="inline"></p>\n',
    }),
    completes('a.jsx', 'const a = <p className="alph‸"></p>\n', 'alpha', {
      result: 'const a = <p className="alpha"></p>\n',
    }),
    completes('a.tsx', 'const a = <p className="alph‸"></p>\n', 'alpha', {
      result: 'const a = <p className="alpha"></p>\n',
    }),
    completes('a.js', 'const a = <p className="alph‸"></p>\n', 'alpha', {
      result: 'const a = <p className="alpha"></p>\n',
    }),
    completes('A.vue', '<template><p class="alph‸"></p></template>\n', 'alpha', {
      result: '<template><p class="alpha"></p></template>\n',
    }),
    completes('A.svelte', '<p class="alph‸"></p>\n', 'alpha', { result: '<p class="alpha"></p>\n' }),
    completes('a.php', '<p class="alph‸"></p>\n', 'alpha', { result: '<p class="alpha"></p>\n' }),
    completes('a.md', '<p class="alph‸"></p>\n', 'alpha', { result: '<p class="alpha"></p>\n' }),
    shows('shows its state in the status bar', 'status.html', '<p>a</p>\n', 'CSS classes cached'),
  ],
}
