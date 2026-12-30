import { accepts, type ExtensionSuite, reports } from '../ExtensionSuite.ts'

const page = (body: string) =>
  `<!DOCTYPE html>\n<html lang="en">\n<head><title>a</title></head>\n<body>\n${body}\n</body>\n</html>\n`

export const suite: ExtensionSuite = {
  id: 'html-validate.vscode-html-validate',
  version: '2.20.5',
  sha256: '1c47cd32d53fce29c34d50d8b3ccac04826682b1c1c6056e15c2460453a9fa6e',
  tests: [
    reports(
      'doctype.html',
      '<!doctype html>\n<html lang="en"><head><title>a</title></head><body></body></html>\n',
      'DOCTYPE should be uppercase',
    ),
    reports('button.html', page('<button>a</button>'), '<button> is missing recommended "type" attribute'),
    reports('image.html', page('<img src="a.png">'), '<img> is missing required "alt" attribute'),
    reports('stray.html', page('</div>'), "Stray end tag '</div>'"),
    reports('id.html', page('<p id="a-b">a</p><p id="a-b">b</p>'), 'Duplicate ID "a-b"'),
    reports('implicit.html', page('<p><div>a</div></p>'), 'Element <p> is implicitly closed by adjacent <div>'),
    reports('deprecated.html', page('<center>a</center>'), '<center> is deprecated'),
    reports('content.html', page('<ul><p>a</p></ul>'), '<p> element is not permitted as content under <ul>'),
    reports('void.html', page('<input type="text"></input>'), 'End tag for <input> must be omitted'),
    reports('attribute.html', page('<p class="a" class="b">a</p>'), 'Attribute "class" duplicated'),
    accepts('accepts a valid page', 'clean.html', page('<p>a</p>‸'), '<img src="a.png">'),
    reports('rules.html', '<!DOCTYPE html>\n<p style="color: red">a</p>\n', 'Inline style is not allowed', {
      files: { '.htmlvalidate.json': '{ "root": true, "rules": { "no-inline-style": "error" } }\n' },
      name: 'reports rules that .htmlvalidate.json selects',
    }),
  ],
}
