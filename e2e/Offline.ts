// VS Code extensions are third-party code. Their tests must not send telemetry or other
// requests, so they only run where nothing but the loopback interface exists.
import { networkInterfaces } from 'node:os'

export const getExternalInterfaces = (interfaces = networkInterfaces()): readonly string[] => {
  return Object.entries(interfaces)
    .filter(([, addresses]) => addresses?.some((address) => !address.internal))
    .map(([name]) => name)
}

export const assertOffline = (): void => {
  const names = getExternalInterfaces()
  if (names.length > 0) {
    throw new Error(`Tests of VS Code extensions need e2e/offline.sh: the network is reachable (${names.join(', ')})`)
  }
}
