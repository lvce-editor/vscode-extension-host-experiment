// Language feature providers that extensions registered in the host.
import { type DocumentFilter, scoreSelector, type SelectorDocument } from './Selector.ts'

export type ProviderKind =
  | 'code-action'
  | 'completion'
  | 'definition'
  | 'document-symbol'
  | 'formatting'
  | 'hover'
  | 'implementation'
  | 'other'
  | 'range-formatting'
  | 'reference'
  | 'rename'
  | 'signature-help'
  | 'type-definition'

export interface Provider {
  readonly handle: number
  readonly kind: ProviderKind
  readonly selector: readonly DocumentFilter[]
  readonly triggerCharacters: readonly string[]
  readonly extensionId?: string
}

export class Providers {
  readonly #providers = new Map<number, Provider>()
  readonly #listeners = new Set<() => void>()

  register(provider: Provider): void {
    this.#providers.set(provider.handle, provider)
    for (const listener of this.#listeners) {
      listener()
    }
  }

  unregister(handle: number): void {
    this.#providers.delete(handle)
  }

  get size(): number {
    return this.#providers.size
  }

  // Groups of equally specific providers, most specific first. Within a group, the
  // provider that was registered last comes first, as in VS Code.
  getGroups(kind: ProviderKind, document: SelectorDocument): readonly (readonly Provider[])[] {
    const groups = new Map<number, Provider[]>()
    for (const provider of [...this.#providers.values()].reverse()) {
      const score = provider.kind === kind ? scoreSelector(provider.selector, document) : 0
      if (score > 0) {
        groups.set(score, [...(groups.get(score) ?? []), provider])
      }
    }
    return [...groups].sort(([a], [b]) => b - a).map(([, providers]) => providers)
  }

  // Many extensions register providers some time after their activation, for example
  // when their language server has started. Resolves when a provider exists and
  // registrations have been quiet for a moment, or after the timeout.
  async waitFor(
    kinds: readonly ProviderKind[],
    document: SelectorDocument,
    { quietTime = 250, timeout = 5000 } = {},
  ): Promise<void> {
    const { promise, resolve } = Promise.withResolvers<void>()
    let quietTimer: ReturnType<typeof setTimeout> | undefined
    const check = (): void => {
      clearTimeout(quietTimer)
      if (kinds.some((kind) => this.getGroups(kind, document).length > 0)) {
        quietTimer = setTimeout(resolve, quietTime)
      }
    }
    const timeoutTimer = setTimeout(resolve, timeout)
    this.#listeners.add(check)
    check()
    try {
      await promise
    } finally {
      clearTimeout(quietTimer)
      clearTimeout(timeoutTimer)
      this.#listeners.delete(check)
    }
  }
}
