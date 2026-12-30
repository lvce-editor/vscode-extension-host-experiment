import { completes, expands, type ExtensionSuite } from '../ExtensionSuite.ts'

export const suite: ExtensionSuite = {
  id: 'EricSia.pythonsnippets3',
  version: '3.3.18',
  sha256: '2e7f358648639620ee7f8cc58b9d0dd9c10ff6c250d0460940b9af2650169ece',
  tests: [
    expands('a.py', 'abs', 'abs(number)'),
    expands('a.py', 'end', '# end '),
    expands('a.py', 'random-choice', 'random.choice(sequence)'),
    expands('a.py', 'random-int', 'random.randint(Start, InclusiveEnd)'),
    expands('a.py', 'class=>', 'class MyClass:\n  pass'),
    expands('a.py', '__init__=>', 'def __init__(self, name, age):\n  self.name = name\n  self.age = age'),
    expands('a.py', 'apply-abs=>int', 'x = abs(-7.25)\nprint(x)'),
    expands('a.py', 'django-url-path', 'path("", views., name=""),'),
    completes('a.py', 'cl‸', 'class=>', { result: 'class MyClass:\n  pass' }),
    completes('a.py', 'IfElse‸', 'IfElse.if-else', { result: 'if ():\n  # comment: \nelse:\n  # comment: \n# end if' }),
    completes('a.py', 'withFile‸', 'withFile-openFile', {
      result: "with open('pyfile.txt', 'r') as f:\n  # Comment: \n  print(f.read())\n# end open file",
    }),
    completes('a.py', 'def f():\n  random-f‸\n', 'random-float', { result: 'def f():\n  random.random()\n' }),
  ],
}
