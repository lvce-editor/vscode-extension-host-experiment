import {
  accepts,
  completes,
  defines,
  expands,
  type ExtensionSuite,
  hovers,
  refers,
  reports,
  runs,
  shows,
} from '../ExtensionSuite.ts'

export const suite: ExtensionSuite = {
  id: 'humao.rest-client',
  version: '0.25.0',
  sha256: '00cb3d6c441687b352e8747a95bf46e98c42107a7bf58a2df06c7e55ed2d8fbd',
  tests: [
    completes('header.http', 'GET http://localhost/x\nConten‸\n', 'Content-Type', {
      result: 'GET http://localhost/x\nContent-Type: \n',
    }),
    completes('method.http', 'DELE‸\n', 'DELETE', { result: 'DELETE \n' }),
    completes('variable.http', '@server = localhost\n\n###\nGET http://{{serv‸}}/x\n', 'server'),
    hovers('hover.http', '@server = localhost\n\n###\nGET http://{{serv‸er}}/x\n', 'localhost'),
    reports('missing.http', 'GET http://{{missing}}/x\n', 'missing is not found'),
    accepts(
      'accepts variables that exist',
      'clean.http',
      '@server = localhost\n\n###\nGET http://{{server}}/x\n‸',
      '{{missing}}',
    ),
    defines(
      'goes to a variable',
      'definition.http',
      '@server = localhost\n\n###\nGET http://{{serv‸er}}/x\n',
      '@server = localhost',
    ),
    refers(
      'finds references of a variable',
      'references.http',
      '@server = localhost\n\n###\nGET http://{{serv‸er}}/x\n',
      2,
    ),
    expands('get.http', 'get', 'GET url HTTP/1.1'),
    expands('post.http', 'post', 'POST url HTTP/1.1\nheader name: header value\n\ncontent'),
    shows('shows the environment in the status bar', 'status.http', 'GET http://localhost/x‸\n', 'No Environment'),
    runs(
      'shows that a request failed',
      'Rest Client: Send Request',
      'send.http',
      'GET http://127.0.0.1:1/x‸\n',
      undefined,
      { notification: 'The connection was rejected' },
    ),
  ],
}
