import { completes, expands, type ExtensionSuite } from '../ExtensionSuite.ts'

export const suite: ExtensionSuite = {
  id: 'wingrunr21.vscode-ruby',
  version: '0.28.0',
  sha256: '7aca019f8bfc011b29bab460a0ae947136e888960fdb0814d784e122ff54e648',
  tests: [
    expands('a.rb', 'begin', 'begin\n  \nrescue => exception\n  \nend'),
    expands('a.rb', 'class', 'class ClassName\n  \nend'),
    expands('a.rb', 'def', 'def method_name\n  \nend'),
    expands('a.rb', 'for', 'for value in enumerable do\n  \nend'),
    expands('a.rb', 'if', 'if test\n  \nend'),
    expands('a.rb', 'loop', 'loop do\n  \nend'),
    expands('a.rb', 'module', 'module ModuleName\n  \nend'),
    expands('a.rb', 'unless', 'unless test\n  \nend'),
    expands('a.rb', 'until', 'until test\n  \nend'),
    expands('a.rb', 'while', 'while test\n  \nend'),
    expands('Rakefile', 'rake', 'namespace : do\n  desc ""\n  task : :environment do\n    \n  end\nend'),
    completes('nested.rb', 'class User\n  def‸\nend\n', 'def', {
      result: 'class User\n  def method_name\n    \n  end\nend\n',
    }),
  ],
}
