import { completes, expands, type ExtensionSuite } from '../ExtensionSuite.ts'

export const suite: ExtensionSuite = {
  id: 'hollowtree.vue-snippets',
  version: '0.1.12',
  sha256: '628510b95d861964ed00320bac0776e587aa56c235f7a78e40aa19dc5a524bb1',
  tests: [
    expands('main.js', 'newVue', 'new Vue({\n  \n})'),
    expands('main.js', 'VueConfigSilent', 'Vue.config.silent = true'),
    expands('main.ts', 'VueConfigProductionTip', 'Vue.config.productionTip = false'),
    expands('main.js', 'VueNextTick', 'Vue.nextTick({\n  \n})'),
    expands('App.vue', 'script', '<script>\nexport default {\n  \n}\n</script>'),
    expands('index.html', 'template', '<template>\n  <div>\n    \n  </div>\n</template>'),
    completes('App.vue', '<p vText‸></p>', 'vText', { result: '<p v-text="msg"></p>' }),
    completes('App.vue', '<p vIf‸></p>', 'vIf', { result: '<p v-if="condition"></p>' }),
    completes('App.vue', '<li vFor‸></li>', 'vFor', {
      result: '<li v-for="(item, index) in items" :key="index"></li>',
    }),
    completes('index.html', '<p vShow‸></p>', 'vShow', { result: '<p v-show="condition"></p>' }),
    completes('index.html', '<input vModel‸>', 'vModel', { result: '<input v-model="something">' }),
    completes('index.html', '<a vOn‸></a>', 'vOn', { result: '<a v-on:event="handle"></a>' }),
  ],
}
