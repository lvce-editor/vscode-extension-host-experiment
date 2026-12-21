// Webview messages cross the Node process and Lvce Editor's webview frame as
// JSON (server-sent events and POST requests). Like VS Code, which keeps
// ArrayBuffers and typed arrays in webview messages, binary values are encoded
// as tagged base64 objects and restored on the other side. Codex streams HTTP
// response bodies to its webview as Uint8Arrays. Used by the Node host
// (Webviews.ts) and by the outer webview frame (src/webview/webviewHost.ts).

const tag = '$lvceVscodeBinary'

const typedArrays = {
  BigInt64Array,
  BigUint64Array,
  Float32Array,
  Float64Array,
  Int16Array,
  Int32Array,
  Int8Array,
  Uint16Array,
  Uint32Array,
  Uint8Array,
  Uint8ClampedArray,
} as const

type TypedArrayName = keyof typeof typedArrays

const getTypedArrayName = (value: ArrayBufferView): TypedArrayName | 'DataView' => {
  if (value instanceof DataView) {
    return 'DataView'
  }
  for (const name of Object.keys(typedArrays) as TypedArrayName[]) {
    if (value instanceof typedArrays[name]) {
      // Node's Buffer is a Uint8Array and arrives as one, like in VS Code.
      return name
    }
  }
  return 'Uint8Array'
}

const toBase64 = (bytes: Uint8Array): string => {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('base64')
  }
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x80_00) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x80_00))
  }
  return btoa(binary)
}

const fromBase64 = (base64: string): Uint8Array<ArrayBuffer> => {
  if (typeof Buffer !== 'undefined') {
    const buffer = Buffer.from(base64, 'base64')
    // A copy that owns its ArrayBuffer, unlike pooled Buffers.
    return new Uint8Array(buffer)
  }
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

const encodeBinary = (value: unknown): unknown => {
  if (value instanceof ArrayBuffer) {
    return { [tag]: 'ArrayBuffer', data: toBase64(new Uint8Array(value)) }
  }
  if (ArrayBuffer.isView(value)) {
    const bytes = new Uint8Array(value.buffer, value.byteOffset, value.byteLength)
    return { [tag]: getTypedArrayName(value), data: toBase64(bytes) }
  }
  return undefined
}

const decodeBinary = (value: any): unknown => {
  const type = value[tag]
  const bytes = fromBase64(value.data)
  if (type === 'ArrayBuffer') {
    return bytes.buffer
  }
  if (type === 'DataView') {
    return new DataView(bytes.buffer)
  }
  const TypedArray = typedArrays[type as TypedArrayName] || Uint8Array
  return new TypedArray(bytes.buffer, 0, bytes.byteLength / (TypedArray.BYTES_PER_ELEMENT || 1))
}

export const stringifyMessage = (message: unknown): string => {
  return JSON.stringify(message, function (this: any, key: string, value: unknown) {
    // The original value: JSON.stringify calls Buffer#toJSON before the replacer.
    const original = key === '' ? value : this[key]
    return encodeBinary(original) ?? value
  })
}

export const parseMessage = (text: string): any => {
  return JSON.parse(text, (_key, value) => {
    if (value && typeof value === 'object' && typeof value[tag] === 'string' && typeof value.data === 'string') {
      return decodeBinary(value)
    }
    return value
  })
}
