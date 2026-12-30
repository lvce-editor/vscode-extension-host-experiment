// Counts every MainThread* call of the host. Methods without an implementation fail
// with an error that names them. Methods that are accepted although Lvce Editor does
// nothing with them are listed separately, so nothing is silently ignored.
export type CallKind = 'implemented' | 'accepted' | 'unimplemented'

export class NotImplementedError extends Error {
  constructor(method: string) {
    super(`${method} is not implemented by vscode-compat-worker`)
    this.name = 'NotImplementedError'
  }
}

const toSortedObject = (counts: ReadonlyMap<string, number>): Record<string, number> => {
  return Object.fromEntries([...counts].sort(([a], [b]) => (a < b ? -1 : 1)))
}

export class CallLog {
  readonly #counts: Record<CallKind, Map<string, number>> = {
    accepted: new Map(),
    implemented: new Map(),
    unimplemented: new Map(),
  }
  readonly #warn: (message: string) => void

  constructor(warn: (message: string) => void) {
    this.#warn = warn
  }

  count(kind: CallKind, method: string): void {
    const counts = this.#counts[kind]
    const count = (counts.get(method) ?? 0) + 1
    counts.set(method, count)
    if (kind === 'unimplemented' && count === 1) {
      this.#warn(`[vscode-compat] not implemented: ${method}`)
    }
  }

  // For calls whose name is only known from their arguments, such as commands.
  fail(method: string): never {
    this.count('unimplemented', method)
    throw new NotImplementedError(method)
  }

  toJSON(): Record<CallKind, Record<string, number>> {
    return {
      accepted: toSortedObject(this.#counts.accepted),
      implemented: toSortedObject(this.#counts.implemented),
      unimplemented: toSortedObject(this.#counts.unimplemented),
    }
  }
}
