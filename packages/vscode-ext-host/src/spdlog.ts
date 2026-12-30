// Stands in for the native module @vscode/spdlog, which the host loads for its log
// files (platform/log/node/spdlogLog.ts). Without it, the host prints an error for
// every log channel. This writes the same files without a native binary.
import { appendFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

const levels = ['trace', 'debug', 'info', 'warning', 'error', 'critical', 'off'] as const

class Logger {
  readonly #path: string
  #level = 2
  #isRaw = false

  constructor(path: string) {
    this.#path = path
    mkdirSync(dirname(path), { recursive: true })
  }

  #write(level: number, message: string): void {
    if (level < this.#level) {
      return
    }
    const line = this.#isRaw ? message : `${new Date().toISOString()} [${levels[level]}] ${message}\n`
    try {
      appendFileSync(this.#path, line)
    } catch {
      // Logging must not break an extension, for example after the profile was removed.
    }
  }

  trace = (message: string): void => this.#write(0, message)
  debug = (message: string): void => this.#write(1, message)
  info = (message: string): void => this.#write(2, message)
  warn = (message: string): void => this.#write(3, message)
  error = (message: string): void => this.#write(4, message)
  critical = (message: string): void => this.#write(5, message)

  setLevel(level: number): void {
    this.#level = level
  }

  // Output channels of extensions bring their own line breaks.
  clearFormatters(): void {
    this.#isRaw = true
  }

  setPattern(): void {}
  flush(): void {}
  drop(): void {}
}

export const setFlushOn = (): void => {}

export const createAsyncRotatingLogger = async (_name: string, path: string): Promise<Logger> => new Logger(path)
