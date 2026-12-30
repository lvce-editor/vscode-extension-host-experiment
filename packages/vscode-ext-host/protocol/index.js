// Entry of the protocol bundle. It is built from the same VS Code commit as the
// host: rpc ids depend on the declaration order in extHost.protocol.ts, so both
// sides must always come from one commit. Typed by index.d.ts, because the VS
// Code sources are downloaded at build time and are not part of the type check.
export { VSBuffer } from '@vs/base/common/buffer.js'
export { URI } from '@vs/base/common/uri.js'
export { ExtHostContext, MainContext } from '@vs/workbench/api/common/extHost.protocol.js'
export {
  createMessageOfType,
  isMessageOfType,
  MessageType,
} from '@vs/workbench/services/extensions/common/extensionHostProtocol.js'
export { RPCProtocol } from '@vs/workbench/services/extensions/common/rpcProtocol.js'
