// The parts of VS Code's private extension host protocol that the compat worker uses.
export class VSBuffer {
  static wrap(data: Uint8Array): VSBuffer
  static fromString(text: string): VSBuffer
  readonly buffer: Uint8Array
  readonly byteLength: number
  toString(): string
}

export interface UriComponents {
  readonly scheme: string
  readonly authority?: string
  readonly path?: string
  readonly query?: string
  readonly fragment?: string
}

export class URI implements UriComponents {
  static file(path: string): URI
  static parse(value: string): URI
  static revive(value: UriComponents): URI
  readonly scheme: string
  readonly authority: string
  readonly path: string
  readonly query: string
  readonly fragment: string
  readonly fsPath: string
  toString(skipEncoding?: boolean): string
}

export interface ProxyIdentifier {
  readonly sid: string
  readonly nid: number
}

// Method name -> implementation or remote call.
export type Methods = Record<string, (...args: any[]) => any>

export const MainContext: Readonly<Record<string, ProxyIdentifier>>
export const ExtHostContext: Readonly<Record<string, ProxyIdentifier>>

export interface Disposable {
  dispose(): void
}

export interface MessagePassingProtocol {
  send(buffer: VSBuffer): void
  readonly onMessage: (listener: (message: VSBuffer) => void) => Disposable
}

export class RPCProtocol {
  constructor(protocol: MessagePassingProtocol)
  getProxy(identifier: ProxyIdentifier): Methods
  set(identifier: ProxyIdentifier, value: object): void
  dispose(): void
}

export const MessageType: {
  readonly Initialized: number
  readonly Ready: number
  readonly Terminate: number
}
export function createMessageOfType(type: number): VSBuffer
export function isMessageOfType(message: VSBuffer, type: number): boolean
