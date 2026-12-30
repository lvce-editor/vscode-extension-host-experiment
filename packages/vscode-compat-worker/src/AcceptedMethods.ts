// Calls that succeed although Lvce Editor does nothing with them. The host makes
// many of them during startup or for optional UI, and extensions do not depend on
// the result. They are counted in the report under "accepted".
const accepted: Readonly<Record<string, readonly string[]>> = {
  MainThreadDebugService: ['$registerDebugTypes'],
  // Lvce Editor's released extension API cannot show decorations inside of a line.
  MainThreadTextEditors: [
    '$registerTextEditorDecorationType',
    '$removeTextEditorDecorationType',
    '$tryRevealRange',
    '$trySetDecorations',
    '$trySetDecorationsFast',
  ],
  MainThreadLanguages: ['$removeLanguageStatus', '$setLanguageStatus'],
  // The host writes output channels to log files itself. There is no output view for them.
  MainThreadOutputService: ['$close', '$dispose', '$update'],
  MainThreadProgress: ['$progressEnd', '$progressReport', '$startProgress'],
  MainThreadSearch: ['$registerTextSearchProvider', '$unregisterProvider'],
  MainThreadStorage: ['$registerExtensionStorageKeysToSync'],
  MainThreadTask: ['$registerSupportedExecutions', '$registerTaskSystem'],
  // Telemetry is turned off, events are dropped.
  MainThreadTelemetry: ['$publicLog', '$publicLog2'],
  MainThreadTerminalService: ['$registerProcessSupport'],
}

export const acceptedMethods: ReadonlySet<string> = new Set(
  Object.entries(accepted).flatMap(([name, methods]) => methods.map((method) => `${name}.${method}`)),
)
