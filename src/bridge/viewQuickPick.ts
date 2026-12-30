export interface ViewQuickPickSource {
  readonly id: string
  readonly name: string
  readonly extensionId: string
}

export interface ViewQuickPickItem {
  readonly description: string
  readonly label: string
  readonly value: string
}

// Quick pick items for the views of VS Code extensions. Views of one extension
// can share a name (Claude Code and Codex each contribute two "Claude Code" or
// "Codex" views, one per sidebar), so the description includes the view id.
// The id is also the value that `VscodeExtensionHost.showView` receives.
export const getViewQuickPickItems = (views: readonly ViewQuickPickSource[]): ViewQuickPickItem[] => {
  return views.map((view) => ({
    description: `${view.extensionId} (${view.id})`,
    label: view.name,
    value: view.id,
  }))
}
