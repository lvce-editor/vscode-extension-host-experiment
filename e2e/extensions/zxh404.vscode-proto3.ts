import { completes, defines, type ExtensionSuite } from '../ExtensionSuite.ts'

export const suite: ExtensionSuite = {
  id: 'zxh404.vscode-proto3',
  version: '0.5.5',
  sha256: '83cd37fe583799d1eb62b736af5ddab0348ccda0397e6485f7f46447e35a1516',
  tests: [
    completes('message.proto', 'syntax = "proto3";\n\nmess‸\n', 'message', { result: 'x' }),
    completes('type.proto', 'syntax = "proto3";\n\nmessage A {\n  str‸\n}\n', 'string', {
      result: 'syntax = "proto3";\n\nmessage A {\n  string\n}\n',
    }),
    completes('own.proto', 'syntax = "proto3";\n\nenum Color {\n  RED = 0;\n}\n\nmessage A {\n  Col‸\n}\n', 'Color', {
      result: 'syntax = "proto3";\n\nenum Color {\n  RED = 0;\n}\n\nmessage A {\n  Color\n}\n',
    }),
    completes('option.proto', 'syntax = "proto3";\n\nmessage A {\n  option dep‸\n}\n', 'deprecated'),
    completes('service.proto', 'syntax = "proto3";\n\nservice S {\n  rp‸\n}\n', 'rpc'),
    completes('repeated.proto', 'syntax = "proto3";\n\nmessage A {\n  repe‸\n}\n', 'repeated'),
    completes('import.proto', 'syntax = "proto3";\n\nimpo‸\n', 'import'),
    completes('enum.proto', 'syntax = "proto3";\n\nenu‸\n', 'enum'),
    defines(
      'goes to an enum',
      'definition.proto',
      'syntax = "proto3";\n\nenum Color {\n  RED = 0;\n}\n\nmessage A {\n  Col‸or color = 1;\n}\n',
      'enum Color {',
    ),
    defines(
      'goes to a message',
      'message-definition.proto',
      'syntax = "proto3";\n\nmessage User {\n  string name = 1;\n}\n\nmessage Post {\n  Us‸er user = 1;\n}\n',
      'message User {',
    ),
    defines(
      'goes to a message in another file',
      'other.proto',
      'syntax = "proto3";\n\nimport "user.proto";\n\nmessage Post {\n  Us‸er user = 1;\n}\n',
      'message User {',
      {
        files: { 'user.proto': 'syntax = "proto3";\n\nmessage User {\n  string name = 1;\n}\n' },
        targetFile: 'user.proto',
      },
    ),
  ],
}
