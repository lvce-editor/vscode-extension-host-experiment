import { completes, type ExtensionSuite } from '../ExtensionSuite.ts'

export const suite: ExtensionSuite = {
  id: 'christian-kohler.npm-intellisense',
  version: '1.4.5',
  sha256: '962b851a7cafbd51f34afeb4a0b91e985caff3947e46218a12b448533d8f60ab',
  files: {
    'package.json': JSON.stringify({
      dependencies: { '@scope/first': '1', lodash: '1', react: '1', 'left-pad': '1' },
      devDependencies: { vitest: '1' },
    }),
  },
  tests: [
    completes('import.js', "import a from 'lod‸'\n", 'lodash', { result: "import a from 'lodash'\n" }),
    completes('require.js', "const a = require('lod‸')\n", 'lodash', { result: "const a = require('lodash')\n" }),
    completes('dash.js', "import a from 'left-p‸'\n", 'left-pad', { result: "import a from 'left-pad'\n" }),
    completes('empty.js', "import a from '‸'\n", 'react', { result: "import a from 'react'\n" }),
    completes('import.ts', "import a from 'rea‸'\n", 'react', { result: "import a from 'react'\n" }),
    completes('names.ts', "import { a, b } from 'rea‸'\n", 'react', { result: "import { a, b } from 'react'\n" }),
    completes('namespace.ts', "import * as a from 'lod‸'\n", 'lodash', { result: "import * as a from 'lodash'\n" }),
    completes('component.tsx', "import React from 'rea‸'\n", 'react', { result: "import React from 'react'\n" }),
    completes('quotes.js', 'import a from "lod‸"\n', 'lodash', { result: 'import a from "lodash"\n' }),
    completes('scope.js', "import a from '@sco‸'\n", '@scope/first', { result: "import a from '@scope/first'\n" }),
    completes('second.js', "import a from 'react'\nimport b from 'lod‸'\n", 'lodash', {
      result: "import a from 'react'\nimport b from 'lodash'\n",
    }),
    completes('dev.ts', "import a from 'vit‸'\n", 'vitest', {
      result: "import a from 'vitest'\n",
      settings: { 'npm-intellisense.scanDevDependencies': true },
    }),
  ],
}
