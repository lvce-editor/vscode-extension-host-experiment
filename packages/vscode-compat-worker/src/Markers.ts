// Diagnostics that extensions publish. The host pushes them at any time, while Lvce
// Editor asks for them, so this stores them and tells listeners about changes.
import type { Range } from './TextModel.ts'

export interface Marker extends Range {
  readonly severity: number
  readonly message: string
  readonly source?: string
  readonly code?: string | { readonly value: string }
}

export type MarkerChange = readonly [uri: string, markers: readonly Marker[] | undefined]

export class Markers {
  // owner (diagnostic collection) -> uri -> markers
  readonly #owners = new Map<string, Map<string, readonly Marker[]>>()
  readonly #listeners = new Set<(uri: string) => void>()
  readonly #published = new Set<string>()

  change(owner: string, changes: readonly MarkerChange[]): void {
    let markersByUri = this.#owners.get(owner)
    if (!markersByUri) {
      markersByUri = new Map()
      this.#owners.set(owner, markersByUri)
    }
    for (const [uri, markers] of changes) {
      if (markers?.length) {
        markersByUri.set(uri, markers)
      } else {
        markersByUri.delete(uri)
      }
      this.#published.add(uri)
    }
    this.#notify(changes.map(([uri]) => uri))
  }

  clear(owner: string): void {
    const uris = [...(this.#owners.get(owner)?.keys() ?? [])]
    this.#owners.delete(owner)
    this.#notify(uris)
  }

  get(uri: string): readonly Marker[] {
    return [...this.#owners.values()].flatMap((markersByUri) => markersByUri.get(uri) ?? [])
  }

  // Whether any extension has published diagnostics for the file, even an empty list.
  hasPublished(uri: string): boolean {
    return this.#published.has(uri)
  }

  onChange(listener: (uri: string) => void): () => void {
    this.#listeners.add(listener)
    return () => {
      this.#listeners.delete(listener)
    }
  }

  #notify(uris: readonly string[]): void {
    for (const uri of new Set(uris)) {
      for (const listener of this.#listeners) {
        listener(uri)
      }
    }
  }
}
