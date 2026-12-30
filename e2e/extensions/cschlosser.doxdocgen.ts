import { completes, type ExtensionSuite } from '../ExtensionSuite.ts'

export const suite: ExtensionSuite = {
  id: 'cschlosser.doxdocgen',
  version: '1.4.0',
  sha256: '32ba123ac1ca49bd36d16c7100a6144b2ac9dadea5d1508b8d78cd187cfdbbbc',
  tests: [
    completes('a.cpp', '/**\n * @bri‸\n */\nint add(int a);\n', 'brief'),
    completes('b.cpp', '/// @para‸\nint add(int a);\n', 'param'),
    completes('c.cpp', '/// @retu‸\nint add(int a);\n', 'return'),
    completes('d.cpp', '/// @tpar‸\nint add(int a);\n', 'tparam'),
    completes('e.cpp', '/// @depre‸\nint add(int a);\n', 'deprecated'),
    completes('f.cpp', '/// @warn‸\nint add(int a);\n', 'warning'),
    completes('g.cpp', '/// @thro‸\nint add(int a);\n', 'throws'),
    completes('h.cpp', '/// @auth‸\nint add(int a);\n', 'author'),
    completes('i.cpp', '/// @todo‸\nint add(int a);\n', 'todo'),
    completes('j.hpp', '/// @exce‸\nint add(int a);\n', 'exception'),
    completes('k.cpp', '/// \\para‸\nint add(int a);\n', 'param'),
  ],
}
