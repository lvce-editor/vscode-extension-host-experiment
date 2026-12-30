// Status bar entries of extensions, shown as items of Lvce Editor's status bar.
import type { Invoke } from './Handlers.ts'

export interface StatusBarEntry {
  readonly command?: string
  readonly name: string
  readonly text: string
  readonly tooltip?: { readonly value: string } | string
}

// "$(sync~spin) Running" -> "Running". Codicons have no counterpart in Lvce Editor.
export const getStatusBarText = (text: string): string => text.replaceAll(/\$\([\w~-]+\)/g, '').trim()

export class StatusBar {
  readonly #bridge: Invoke
  // One update after another, so that the last state of an entry wins.
  #queue: Promise<unknown> = Promise.resolve()

  constructor(bridge: Invoke) {
    this.#bridge = bridge
  }

  set(id: string, { command, name, text, tooltip }: StatusBarEntry): void {
    const label = getStatusBarText(text)
    const title = typeof tooltip === 'string' ? tooltip : tooltip?.value
    // An entry that is only an icon is shown with its name.
    this.#send('setStatusBarItem', id, { command, name, text: label || name, title: title || name })
  }

  remove(id: string): void {
    this.#send('removeStatusBarItem', id)
  }

  #send(method: string, ...args: readonly unknown[]): void {
    this.#queue = this.#queue
      .then(() => this.#bridge(method, ...args))
      .catch((error) => console.error(`[vscode-compat] failed to update the status bar: ${error}`))
  }
}
