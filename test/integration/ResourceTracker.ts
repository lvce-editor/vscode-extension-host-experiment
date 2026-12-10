// Records where timers and worker threads are created, so that a test can
// report what keeps the process alive. Neither shows up as an active handle.
import workerThreads from 'node:worker_threads'

const timers = new Map<NodeJS.Timeout, string>()
const workers = new Map<workerThreads.Worker, string>()

const getStack = (): string => {
  return (new Error().stack || '').split('\n').slice(3, 15).join('\n')
}

export const trackResources = (): void => {
  for (const name of ['setTimeout', 'setInterval'] as const) {
    const original = globalThis[name] as (...args: any[]) => NodeJS.Timeout
    ;(globalThis as any)[name] = (...args: any[]) => {
      const timer = original(...args)
      timers.set(timer, `${name}\n${getStack()}`)
      return timer
    }
  }
  const OriginalWorker = workerThreads.Worker
  ;(workerThreads as any).Worker = class extends OriginalWorker {
    constructor(...args: ConstructorParameters<typeof OriginalWorker>) {
      super(...args)
      const stack = getStack()
      workers.set(this, stack)
      this.once('exit', () => workers.delete(this))
    }
  }
}

// Timers that are still referenced and workers that are still running.
export const describeLiveResources = (): string[] => {
  const result: string[] = []
  for (const [timer, stack] of timers) {
    if (timer.hasRef() && !(timer as any)._destroyed) {
      result.push(stack)
    }
  }
  for (const stack of workers.values()) {
    result.push(`Worker\n${stack}`)
  }
  return result
}
