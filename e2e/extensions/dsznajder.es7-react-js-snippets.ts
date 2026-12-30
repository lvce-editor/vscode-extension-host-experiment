import { expands, type ExtensionSuite } from '../ExtensionSuite.ts'

export const suite: ExtensionSuite = {
  id: 'dsznajder.es7-react-js-snippets',
  version: '4.4.3',
  sha256: '4b727b2573f28dd4356dda726fac58e6028f6619cdb6015a294f4624fc4ffe3f',
  tests: [
    expands('App.jsx', 'clg', 'console.log(first)'),
    expands('App.tsx', 'clg', 'console.log(first)'),
    expands('log.js', 'clo', "console.log('first', first)"),
    expands('log.ts', 'clj', "console.log('first', JSON.stringify(first, null, 2))"),
    expands('App.jsx', 'useStateSnippet', 'const [first, setFirst] = useState(second)'),
    expands('App.tsx', 'useRefSnippet', 'const first = useRef(second)'),
    expands('App.jsx', 'useMemoSnippet', 'useMemo(() => first, [second])'),
    expands('App.jsx', 'useReducerSnippet', 'const [state, dispatch] = useReducer(first, second, third)'),
    expands('imports.js', 'ima', "import { second as third } from 'first'"),
    expands('App.jsx', 'imbr', "import { BrowserRouter as Router } from 'react-router-dom'"),
    expands('types.ts', 'expint', 'export interface first {second}'),
    expands('types.ts', 'exptp', 'export type first = {second}'),
    expands('time.js', 'ctm', "console.time('first')"),
  ],
}
