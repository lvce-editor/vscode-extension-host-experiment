// VS Code's protocol over the MessagePort whose other end the unmodified host holds.
import {
  createMessageOfType,
  isMessageOfType,
  type MessagePassingProtocol,
  MessageType,
  VSBuffer,
} from '../../vscode-ext-host/protocol/index.js'

export interface ConnectionPort {
  onmessage: ((event: { readonly data: any }) => void) | null
  postMessage(message: unknown): void
  start(): void
}

const handshakeTimeout = 60_000

// Messages are kept until somebody listens, like VS Code's BufferedEmitter.
export const createProtocol = (port: ConnectionPort): MessagePassingProtocol => {
  const buffer: VSBuffer[] = []
  let listener: ((message: VSBuffer) => void) | undefined
  port.onmessage = (event) => {
    const message = VSBuffer.wrap(event.data)
    if (listener) {
      listener(message)
    } else {
      buffer.push(message)
    }
  }
  port.start()
  return {
    onMessage(newListener) {
      listener = newListener
      while (buffer.length > 0 && listener === newListener) {
        newListener(buffer.shift()!)
      }
      return {
        dispose() {
          if (listener === newListener) {
            listener = undefined
          }
        },
      }
    },
    send(message) {
      port.postMessage(message.buffer)
    },
  }
}

// The host sends "ready", gets its initialization data and answers "initialized".
export const performHandshake = async (protocol: MessagePassingProtocol, initData: object): Promise<void> => {
  const { promise, reject, resolve } = Promise.withResolvers<void>()
  const timer = setTimeout(() => {
    reject(new Error(`The VS Code extension host did not start within ${handshakeTimeout} ms`))
  }, handshakeTimeout)
  const subscription = protocol.onMessage((message) => {
    if (isMessageOfType(message, MessageType.Ready)) {
      protocol.send(VSBuffer.fromString(JSON.stringify(initData)))
    } else if (isMessageOfType(message, MessageType.Initialized)) {
      // The next message already belongs to the rpc protocol.
      subscription.dispose()
      resolve()
    } else {
      reject(new Error('Unexpected message from the VS Code extension host during the handshake'))
    }
  })
  try {
    await promise
  } finally {
    clearTimeout(timer)
  }
}

export const terminate = (protocol: MessagePassingProtocol): void => {
  protocol.send(createMessageOfType(MessageType.Terminate))
}
