import { accepts, type ExtensionSuite, reports } from '../ExtensionSuite.ts'

export const suite: ExtensionSuite = {
  id: 'streetsidesoftware.code-spell-checker',
  version: '4.10.0',
  sha256: '0b587a38c4c78887a782158f727bbdaddfab2deae3ce0d80efbab40d56475638',
  tests: [
    reports('markdown.md', 'This is wrnog\n', '"wrnog":'),
    reports('comment.js', '// a mispeled word\n', '"mispeled":'),
    reports('identifier.js', 'const recieve = 1\n', '"recieve":'),
    reports('camel.ts', 'const myRecievedValue = 1\n', '"Recieved"'),
    reports('string.py', "x = 'seperate'\n", '"seperate":'),
    reports('text.txt', 'my adress\n', '"adress":'),
    reports('page.html', '<p>accross</p>\n', '"accross":'),
    reports('config.md', 'fooqux barqux\n', '"barqux":', {
      files: { 'cspell.json': '{ "version": "0.2", "words": ["fooqux"] }\n' },
      name: 'accepts words of cspell.json',
    }),
    accepts('accepts correct text', 'clean.md', 'This is right\n‸', 'wrnog\n'),
    reports('flagged.md', 'please avoid this\n', '"avoid": Forbidden word', {
      files: { 'cspell.json': '{ "version": "0.2", "flagWords": ["avoid"] }\n' },
      name: 'reports words that cspell.json forbids',
    }),
  ],
}
