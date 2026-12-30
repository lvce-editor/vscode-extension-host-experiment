import { expands, type ExtensionSuite } from '../ExtensionSuite.ts'

export const suite: ExtensionSuite = {
  id: 'xabikos.JavaScriptSnippets',
  version: '1.8.0',
  sha256: '5c13c2a95cbeb3f2498a3e5d731be52df141628b155e34a5bdb69a437b3883fd',
  tests: [
    expands('a.js', 'imp', "import moduleName from 'module';"),
    expands('a.ts', 'imd', "import {  } from 'module';"),
    expands('a.js', 'rqr', "require('package');"),
    expands('a.js', 'req', "const packageName = require('package');"),
    expands('a.js', 'enf', 'export const functionName = (params) => {\n  \n};\n'),
    expands('Button.js', 'edf', 'export default function Button(params) {\n  \n};\n'),
    expands('a.ts', 'ecl', 'export default class className {\n  \n};\n'),
    expands('a.js', 'fre', 'array.forEach(currentItem => {\n  \n});'),
    expands('a.jsx', 'fof', 'for (const item of object) {\n  \n}'),
    expands('a.tsx', 'nfn', 'const name = (params) => {\n  \n}'),
    expands('a.js', 'sto', 'setTimeout(() => {\n  \n}, delayInms);'),
    expands('a.js', 'prom', 'return new Promise((resolve, reject) => {\n  \n});'),
    expands('a.vue', 'clg', 'console.log(object);'),
    expands('a.js', 'clo', "console.log('object :>> ', object);"),
  ],
}
