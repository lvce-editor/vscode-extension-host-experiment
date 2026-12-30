import assert from 'node:assert/strict'
import { test } from 'node:test'
import { acceptedMethods } from '../packages/vscode-compat-worker/src/AcceptedMethods.ts'
import { CallLog, NotImplementedError } from '../packages/vscode-compat-worker/src/CallLog.ts'
import { createMainThreadObject, registerMainThread } from '../packages/vscode-compat-worker/src/MainThread.ts'

const setup = () => {
  const warnings: string[] = []
  return { log: new CallLog((message) => warnings.push(message)), warnings }
}

test('answers implemented methods and counts them', () => {
  const { log } = setup()
  const object: any = createMainThreadObject('MainThreadExample', { $add: (a: number, b: number) => a + b }, log)
  assert.equal(object.$add(1, 2), 3)
  assert.equal(object.$add(3, 4), 7)
  assert.deepEqual(log.toJSON().implemented, { 'MainThreadExample.$add': 2 })
})

test('fails with a clear error for methods without an implementation, and counts each call', () => {
  const { log, warnings } = setup()
  const object: any = createMainThreadObject('MainThreadExample', {}, log)
  const expected = {
    message: 'MainThreadExample.$missing is not implemented by vscode-compat-worker',
    name: 'NotImplementedError',
  }
  assert.throws(() => object.$missing(), expected)
  assert.throws(() => object.$missing(), NotImplementedError)
  assert.deepEqual(log.toJSON().unimplemented, { 'MainThreadExample.$missing': 2 })
  // The console names it once.
  assert.deepEqual(warnings, ['[vscode-compat] not implemented: MainThreadExample.$missing'])
})

test('counts accepted methods separately', () => {
  const { log, warnings } = setup()
  assert.ok(acceptedMethods.has('MainThreadTelemetry.$publicLog2'))
  const object: any = createMainThreadObject('MainThreadTelemetry', {}, log)
  assert.equal(object.$publicLog2('event'), undefined)
  assert.deepEqual(log.toJSON(), {
    accepted: { 'MainThreadTelemetry.$publicLog2': 1 },
    implemented: {},
    unimplemented: {},
  })
  assert.deepEqual(warnings, [])
})

test('is not mistaken for a promise or a class instance', () => {
  const object: any = createMainThreadObject('MainThreadExample', {}, setup().log)
  assert.equal(object.then, undefined)
  assert.equal(object.toJSON, undefined)
})

test('registers an object for every id of the protocol', () => {
  const { log } = setup()
  const registered = new Map<string, any>()
  const mainContext = { MainThreadA: { nid: 1, sid: 'MainThreadA' }, MainThreadB: { nid: 2, sid: 'MainThreadB' } }
  const rpc = { set: (id: { sid: string }, value: object) => void registered.set(id.sid, value) }
  registerMainThread(rpc, mainContext, { MainThreadA: { $ping: () => 'pong' } }, log)
  assert.equal(registered.get('MainThreadA').$ping(), 'pong')
  assert.throws(() => registered.get('MainThreadB').$ping(), NotImplementedError)
  assert.throws(
    () => registerMainThread(rpc, mainContext, { MainThreadTypo: {} }, log),
    /MainThreadTypo does not exist/,
  )
})
