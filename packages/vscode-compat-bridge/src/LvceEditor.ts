// The functions of Lvce Editor that the compat worker uses. It cannot call them itself:
// only the extension worker is connected to Lvce Editor.
import {
  executeCommand,
  openUri,
  registerStatusBarItemProvider,
  showNotification,
  showQuickInput,
  showQuickPick,
} from '@lvce-editor/api'
import { ExtensionManagementWorker } from '@lvce-editor/rpc-registry'

interface OffsetEdit {
  readonly startOffset: number
  readonly endOffset: number
  readonly inserted: string
}

interface StatusBarItem {
  readonly command?: string
  readonly name: string
  readonly text: string
  readonly title: string
}

const showMessage = (type: 'error' | 'info' | 'warning', message: string): void => {
  console.info(`[vscode-compat] message (${type}): ${message}`)
  showNotification(type, message).catch((error) => {
    console.error(`[vscode-compat] failed to show a message: ${error}`)
  })
}

const isActive = async (uri: string): Promise<boolean> => {
  const document = (await executeCommand('GetActiveEditor.getTextDocument')) as { readonly uri: string } | undefined
  return document?.uri === uri
}

export const getActiveEditor = async () => {
  const id = await executeCommand('GetActiveEditor.getActiveEditorId')
  if (typeof id !== 'number' || id === -1) {
    return undefined
  }
  const [document, selections, languageId] = await Promise.all([
    executeCommand('GetActiveEditor.getTextDocument') as Promise<{ text: string; uri: string } | undefined>,
    executeCommand('GetActiveEditor.getSelections') as Promise<readonly number[]>,
    executeCommand('Editor.getLanguageId', id).catch(() => ''),
  ])
  return (
    document && {
      languageId: typeof languageId === 'string' && languageId !== 'unknown' ? languageId : '',
      selections: [...selections],
      text: document.text,
      uri: document.uri,
    }
  )
}

let refreshTimer: ReturnType<typeof setTimeout> | undefined

const statusBarItems = new Map<
  string,
  { item: StatusBarItem; readonly provider: { refresh(): Promise<void>; dispose(): any } }
>()

export const lvceEditorCommands = {
  async applyEdits(uri: string, expectedText: string, edits: readonly OffsetEdit[]): Promise<boolean> {
    const [id, document] = await Promise.all([
      executeCommand('GetActiveEditor.getActiveEditorId'),
      executeCommand('GetActiveEditor.getTextDocument') as Promise<{ text: string; uri: string } | undefined>,
    ])
    // The user typed in the meantime, or changed to another file.
    if (document?.uri !== uri || document.text !== expectedText) {
      return false
    }
    await executeCommand('Viewlet.executeViewletCommand', id, 'applyDocumentEdits', edits)
    return true
  },
  getActiveEditor,
  openUri,
  // Lvce Editor only asks for diagnostics after changes, but extensions publish them at any time.
  refreshDiagnostics(): void {
    refreshTimer ??= setTimeout(() => {
      refreshTimer = undefined
      executeCommand('Editor.updateDiagnosticsAll').catch((error) => {
        console.error(`[vscode-compat] failed to refresh diagnostics: ${error}`)
      })
    }, 50)
  },
  async removeStatusBarItem(id: string): Promise<void> {
    const entry = statusBarItems.get(id)
    statusBarItems.delete(id)
    await entry?.provider.dispose()
  },
  save: () => executeCommand('Main.save'),
  async setSelections(uri: string, selections: readonly number[]): Promise<void> {
    if (await isActive(uri)) {
      await executeCommand('GetActiveEditor.setSelections', selections)
    }
  },
  async setStatusBarItem(id: string, item: StatusBarItem): Promise<void> {
    const entry = statusBarItems.get(id)
    if (entry) {
      entry.item = item
      await entry.provider.refresh()
      return
    }
    const provider = registerStatusBarItemProvider({
      getStatusBarItem: () => {
        const { command, name, text, title } = statusBarItems.get(id)?.item ?? item
        return { ...(command && { command }), id: `vscode-compat.${id}`, name, text, tooltip: title }
      },
      id: `vscode-compat.${id}`,
    } as any)
    statusBarItems.set(id, { item, provider: provider as any })
  },
  showMessage,
  showQuickInput: (placeholder: string, value: string | undefined) =>
    showQuickInput({ placeholder, value: value ?? '' } as any),
  // The index of the chosen item.
  async showQuickPick(
    items: readonly { readonly description: string; readonly label: string }[],
    placeholder: string,
  ): Promise<number | undefined> {
    const picked: any = await showQuickPick({
      items: items.map((item, index) => ({ ...item, value: index })),
      placeholder,
    } as any)
    return typeof picked === 'object' ? picked?.value : picked
  },
  // Needs the permission in Manifest.ts. Extensions of Lvce Editor cannot read the clipboard.
  writeClipboard: (text: string) => ExtensionManagementWorker.invoke('Extensions.writeClipboardText', text),
}
