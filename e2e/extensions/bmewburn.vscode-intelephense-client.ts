import {
  accepts,
  completes,
  defines,
  type ExtensionSuite,
  formats,
  hovers,
  refers,
  reports,
} from '../ExtensionSuite.ts'

const add = '<?php\nfunction add(int $a): int { return $a; }\n\n'
const dog = "<?php\nclass Dog {\n  public function bark(): string { return 'a'; }\n}\n\n$dog = new Dog();\n"

export const suite: ExtensionSuite = {
  id: 'bmewburn.vscode-intelephense-client',
  version: '1.18.5',
  sha256: '124e5ad2b7478c52ba68e35629d6ab0c1871fa89012defda8984b1377ff6e618',
  tests: [
    completes('variable.php', '<?php\n$name = 1;\necho $na‸;\n', '$name', {
      result: '<?php\n$name = 1;\necho $name;\n',
    }),
    completes('function.php', '<?php\nstrl‸\n', 'strlen', { result: '<?php\nstrlen()\n' }),
    completes('method.php', `${dog}$dog->ba‸\n`, 'bark'),
    completes('keyword.php', '<?php\nforea‸\n', 'foreach'),
    hovers('builtin.php', "<?php\nstrl‸en('a');\n", 'Get string length'),
    hovers('hover.php', `${add}ad‸d(1);\n`, 'function add(int $a): int'),
    hovers('hover-variable.php', '<?php\n$dog = 1;\necho $do‸g;\n', 'int $dog'),
    reports('brace.php', '<?php\nfunction f() {\n', "Unexpected 'EndOfFile'"),
    reports('semicolon.php', '<?php\n$x = 1\n$y = 2;\n', "Unexpected 'VariableName'"),
    accepts('accepts a valid file', 'clean.php', '<?php\n$x = 1;\n‸', 'echo $x echo\n'),
    formats('formats', 'format.php', '<?php\nif(true){echo 1;}\n', '<?php\nif (true) {\n  echo 1;\n}\n'),
    defines('goes to a function', 'definition.php', `${add}ad‸d(1);\n`, 'function add(int $a): int { return $a; }'),
    defines('goes to a class', 'class.php', '<?php\nclass Dog {}\n$d = new Do‸g();\n', 'class Dog {}'),
    refers('finds references', 'references.php', `${add}ad‸d(1);\n`, 2),
  ],
}
