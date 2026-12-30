import { completes, defines, type ExtensionSuite, hovers, refers, reports } from '../ExtensionSuite.ts'

const name = 'variable "name" {\n  type = string\n}\n\n'

export const suite: ExtensionSuite = {
  id: 'hashicorp.terraform',
  version: '2.40.1',
  targetPlatform: 'linux-x64',
  sha256: '08b891a1febd928e7099cea0a75ff9a822e8ae3eb1523ac1b751e0d5f42ce657',
  tests: [
    completes('reference.tf', `${name}output "x" {\n  value = var.na‸\n}\n`, 'var.name'),
    completes('block.tf', 'vari‸\n', 'variable'),
    completes('attribute.tf', 'variable "name" {\n  descr‸\n}\n', 'description'),
    completes('function.tf', 'output "x" {\n  value = upp‸\n}\n', 'upper'),
    hovers('hover.tf', `${name}output "x" {\n  value = var.na‸me\n}\n`, 'var.name'),
    hovers('keyword.tf', 'vari‸able "name" {\n}\n', 'variable'),
    hovers('attribute-hover.tf', 'variable "name" {\n  ty‸pe = string\n}\n', 'type'),
    reports('missing.tf', 'output "x" {\n  value = var.missing\n}\n', 'No declaration found for "var.missing"'),
    reports('attribute-missing.tf', 'output "x" {\n}\n', 'Required attribute "value" not specified'),
    reports('unknown.tf', 'unknown "x" {\n}\n', 'Blocks of type "unknown" are not expected here'),
    defines(
      'goes to a variable',
      'definition.tf',
      `${name}output "x" {\n  value = var.na‸me\n}\n`,
      'variable "name" {',
    ),
    refers(
      'finds references of a variable',
      'references.tf',
      `vari‸able "name" {\n  type = string\n}\n\noutput "x" {\n  value = var.name\n}\n`,
      1,
    ),
  ],
}
