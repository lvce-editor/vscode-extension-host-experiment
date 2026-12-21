import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseMessage, stringifyMessage } from '../src/host/WebviewMessages.ts'

test('binary values in webview messages survive the JSON relay', () => {
  const buffer = new Uint8Array([1, 2, 3, 255]).buffer
  const message = {
    buffer,
    // Codex streams response bodies to its webview like this.
    chunk: ['bytes', new TextEncoder().encode('{"a":1}')],
    floats: new Float64Array([0.5, -2]),
    nodeBuffer: Buffer.from('hi'),
    offsetView: new Uint16Array(new Uint16Array([7, 8, 9]).buffer, 2, 2),
    text: 'plain',
    view: new DataView(new Uint8Array([4, 5]).buffer),
  }
  const result = parseMessage(stringifyMessage(message))
  assert.ok(result.buffer instanceof ArrayBuffer)
  assert.deepEqual([...new Uint8Array(result.buffer)], [1, 2, 3, 255])
  assert.equal(result.chunk[0], 'bytes')
  assert.ok(result.chunk[1] instanceof Uint8Array)
  assert.equal(new TextDecoder().decode(result.chunk[1]), '{"a":1}')
  assert.ok(result.floats instanceof Float64Array)
  assert.deepEqual([...result.floats], [0.5, -2])
  // Like in VS Code, a Node Buffer arrives as a Uint8Array.
  assert.equal(result.nodeBuffer.constructor, Uint8Array)
  assert.equal(new TextDecoder().decode(result.nodeBuffer), 'hi')
  assert.ok(result.offsetView instanceof Uint16Array)
  assert.deepEqual([...result.offsetView], [8, 9])
  assert.ok(result.view instanceof DataView)
  assert.equal(result.view.getUint8(1), 5)
  assert.equal(result.text, 'plain')
  assert.deepEqual(parseMessage(stringifyMessage({ a: [1, null, 'x'] })), { a: [1, null, 'x'] })
  assert.ok(parseMessage(stringifyMessage(new Uint8Array([9]))) instanceof Uint8Array)
})
