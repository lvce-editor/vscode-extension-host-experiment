import {
  completes,
  defines,
  type ExtensionSuite,
  formats,
  hovers,
  refers,
  renames,
  reports,
} from '../ExtensionSuite.ts'

const component = "<script>\n  let name = 'x'\n</script>\n\n<h1>Hello {na‸me}</h1>\n"

export const suite: ExtensionSuite = {
  id: 'svelte.svelte-vscode',
  version: '110.4.0',
  sha256: 'fc58a03aa76f9208eececd54645a782d3c56824780c6c0d5203b7ce6b7c7536f',
  tests: [
    hovers('Hover.svelte', component, 'let name: string'),
    completes('Expression.svelte', '<script>\n  let counter = 1\n</script>\n\n<p>{coun‸}</p>\n', 'counter', {
      result: '<script>\n  let counter = 1\n</script>\n\n<p>{counter}</p>\n',
    }),
    completes('Script.svelte', "<script>\n  const text = 'a'\n  text.toUpp‸\n</script>\n", 'toUpperCase'),
    completes('Tag.svelte', '<butt‸\n', 'button'),
    completes('Style.svelte', '<p>a</p>\n\n<style>\n  p { colo‸ }\n</style>\n', 'color'),
    completes('Block.svelte', '{#ea‸}\n', 'each'),
    reports(
      'Types.svelte',
      '<script lang="ts">\n  const count: number = \'a\'\n</script>\n\n<p>{count}</p>\n',
      "Type 'string' is not assignable to type 'number'",
    ),
    reports(
      'Missing.svelte',
      '<script lang="ts">\n  const count = missing\n</script>\n\n<p>{count}</p>\n',
      "Cannot find name 'missing'",
    ),
    reports('Image.svelte', '<img src="a.png">\n', '`<img>` element should have an alt attribute'),
    reports(
      'Unused.svelte',
      '<p>a</p>\n\n<style>\n  .unused { color: red; }\n</style>\n',
      'Unused CSS selector ".unused"',
    ),
    formats(
      'formats scripts',
      'Format.svelte',
      '<script>\nlet   a = 1\n</script>\n<p>{a}</p>\n',
      '<script>\n  let a = 1;\n</script>\n\n<p>{a}</p>\n',
    ),
    formats(
      'formats markup',
      'Markup.svelte',
      '<div><p>a</p>\n<p>b</p></div>\n',
      '<div>\n  <p>a</p>\n  <p>b</p>\n</div>\n',
    ),
    defines('goes to the declaration', 'Definition.svelte', component, "  let name = 'x'"),
    refers('finds references', 'References.svelte', component, 2),
    renames(
      'renames a variable',
      'Rename.svelte',
      component,
      'title',
      "<script>\n  let title = 'x'\n</script>\n\n<h1>Hello {title}</h1>\n",
    ),
  ],
}
