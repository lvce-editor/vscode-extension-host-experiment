// Registers an object for every MainThread* id, so that each call of the host is
// either answered, explicitly accepted, or rejected and counted.
import type { Methods, ProxyIdentifier } from '../../vscode-ext-host/protocol/index.js'
import { acceptedMethods } from './AcceptedMethods.ts'
import type { CallLog } from './CallLog.ts'

export type MainThreadHandlers = Readonly<Record<string, Methods>>

export const createMainThreadObject = (name: string, methods: Methods, log: CallLog): object => {
  return new Proxy(Object.create(null), {
    get(_target, method) {
      // VS Code's rpc protocol calls only names with this prefix.
      if (typeof method !== 'string' || !method.startsWith('$')) {
        return undefined
      }
      const id = `${name}.${method}`
      return (...args: readonly unknown[]) => {
        if (Object.hasOwn(methods, method)) {
          log.count('implemented', id)
          return methods[method](...args)
        }
        if (acceptedMethods.has(id)) {
          log.count('accepted', id)
          return undefined
        }
        return log.fail(id)
      }
    },
  })
}

export const registerMainThread = (
  rpc: { set(identifier: ProxyIdentifier, value: object): void },
  mainContext: Readonly<Record<string, ProxyIdentifier>>,
  handlers: MainThreadHandlers,
  log: CallLog,
): void => {
  for (const name of Object.keys(handlers)) {
    if (!(name in mainContext)) {
      throw new Error(`${name} does not exist in the pinned VS Code protocol`)
    }
  }
  for (const [name, identifier] of Object.entries(mainContext)) {
    rpc.set(identifier, createMainThreadObject(name, handlers[name] ?? {}, log))
  }
}
