import {
  completes,
  defines,
  type ExtensionSuite,
  fixes,
  formats,
  hovers,
  refers,
  renames,
  reports,
} from '../ExtensionSuite.ts'

const user = 'model User {\n  id Int @id\n  posts Post[]\n}\n'
const post =
  '\nmodel Post {\n  id Int @id\n  user User @relation(fields: [userId], references: [id])\n  userId Int\n}\n'

export const suite: ExtensionSuite = {
  id: 'Prisma.prisma',
  version: '31.13.0',
  sha256: '6ab57f90c40280df753740fd78e2655f3f767fc1dd2cc5b536a764c43f742eb9',
  tests: [
    completes('attributes.prisma', 'model A {\n  id Int @i‸\n}\n', '@id', { result: 'model A {\n  id Int @id\n}\n' }),
    completes('defaults.prisma', 'model A {\n  id Int @def‸\n}\n', '@default'),
    completes('types.prisma', 'model A {\n  id Dec‸\n}\n', 'Decimal'),
    completes('models.prisma', 'model User {\n  id Int @id\n}\n\nmodel Post {\n  id Int @id\n  user Us‸\n}\n', 'User'),
    completes('blocks.prisma', 'dat‸', 'datasource'),
    hovers('hover.prisma', user.replace('User', 'Us‸er') + post, 'model User'),
    reports('attribute.prisma', 'model A {\n  id Int @idd\n}\n', 'Attribute not known: "@idd"'),
    reports('type.prisma', 'model A {\n  id Int @id\n  b Missing\n}\n', 'Type "Missing" is neither a built-in type'),
    reports('id.prisma', 'model A {\n  b Int\n}\n', 'Each model must have at least one unique criteria'),
    formats(
      'formats',
      'format.prisma',
      'model User {\n  id Int @id\n  name String?\n}\n',
      'model User {\n  id   Int     @id\n  name String?\n}\n',
    ),
    formats('formats enums', 'enum.prisma', 'enum Role {\nADMIN\n  USER\n}\n', 'enum Role {\n  ADMIN\n  USER\n}\n'),
    defines('goes to a model', 'definition.prisma', user + post.replace('user User', 'user Us‸er'), 'model User {'),
    refers('finds references of a model', 'references.prisma', user.replace('User', 'Us‸er') + post, 2),
    renames(
      'renames a model',
      'rename.prisma',
      'model Us‸er {\n  id Int @id\n}\n',
      'Person',
      'model Person {\n  id Int @id\n\t@@map("User")\n}\n',
    ),
    fixes(
      "Create new model 'Missing'",
      'model.prisma',
      'model A {\n  id Int @id\n  b Missing‸\n}\n',
      'model A {\n  id Int @id\n  b Missing\n}\nmodel Missing {\n\n}\n',
    ),
    fixes(
      "Create new enum 'Missing'",
      'enum-fix.prisma',
      'model A {\n  id Int @id\n  b Missing‸\n}\n',
      'model A {\n  id Int @id\n  b Missing\n}\nenum Missing {\n\n}\n',
    ),
  ],
}
