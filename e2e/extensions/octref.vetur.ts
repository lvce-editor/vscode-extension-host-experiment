import { completes, defines, type ExtensionSuite, formats, hovers, refers, reports } from '../ExtensionSuite.ts'

export const suite: ExtensionSuite = {
  id: 'octref.vetur',
  version: '0.37.3',
  sha256: '959b6bf5555e825a009bee160c4b99777ab2c03b9eeca13465ceaaaf4fb62b4d',
  files: { 'jsconfig.json': '{}\n', 'package.json': '{ "dependencies": { "vue": "2.6.0" } }\n' },
  tests: [
    completes('Directive.vue', '<template>\n  <p v-‸></p>\n</template>\n', 'v-if'),
    completes('Tag.vue', '<template>\n  <butt‸\n</template>\n', 'button'),
    completes('Style.vue', '<style>\na { colo‸ }\n</style>\n', 'color'),
    completes('Script.vue', "<script>\nconst text = 'a'\ntext.toUpp‸\nexport default {}\n</script>\n", 'toUpperCase'),
    completes('Scss.vue', '<style lang="scss">\na { b { colo‸ } }\n</style>\n', 'color'),
    hovers(
      'Hover.vue',
      "<script>\nconst name = 'x'\nconsole.log(na‸me)\nexport default {}\n</script>\n",
      'const name: "x"',
    ),
    hovers('HoverDirective.vue', '<template>\n  <p v-i‸f="a"></p>\n</template>\n', 'Conditionally renders the element'),
    reports(
      'Key.vue',
      '<template>\n  <div><p v-for="a in b">{{ a }}</p></div>\n</template>\n',
      "Elements in iteration expect to have 'v-bind:key' directives",
    ),
    reports('Property.vue', '<style>\na { colr: 1 }\n</style>\n', "Unknown property: 'colr'"),
    reports(
      'Types.vue',
      '<script lang="ts">\nconst a: number = \'x\'\nexport default {}\n</script>\n',
      "Type 'string' is not assignable to type 'number'",
    ),
    formats(
      'formats styles',
      'Format.vue',
      '<template>\n<p>a</p>\n</template>\n<style>\na{color:red}\n</style>\n',
      '<template>\n  <p>a</p>\n</template>\n<style>\na {\n  color: red;\n}\n</style>\n',
    ),
    formats(
      'formats scripts',
      'FormatScript.vue',
      "<script>\nconst a   = 'x'\nexport default {}\n</script>\n",
      '<script>\nconst a = "x";\nexport default {};\n</script>\n',
    ),
    defines(
      'goes to a variable',
      'Definition.vue',
      "<script>\nconst name = 'x'\nconsole.log(na‸me)\nexport default {}\n</script>\n",
      "const name = 'x'",
    ),
    refers(
      'finds references',
      'References.vue',
      "<script>\nconst name = 'x'\nconsole.log(na‸me)\nexport default {}\n</script>\n",
      2,
    ),
  ],
}
