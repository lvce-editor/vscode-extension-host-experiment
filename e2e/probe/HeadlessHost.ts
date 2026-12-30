// VS Code's unmodified extension host and the compat worker's session in one plain
// Node process, without Lvce Editor. For trying out extensions quickly; the e2e tests
// use the real editor.
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { MessageChannel } from 'node:worker_threads'
import { applyOffsetEdits, type OffsetEdit } from '../../packages/vscode-compat-worker/src/Editor.ts'
import { Session } from '../../packages/vscode-compat-worker/src/Session.ts'
import { createServices } from '../../packages/vscode-ext-host/src/Services.ts'
import { paths, vscode } from '../../scripts/Config.ts'

export interface HeadlessEditor {
  uri: string
  languageId: string
  text: string
  selections: readonly number[]
}

export interface HeadlessHost {
  readonly session: Session
  readonly editor: { active: HeadlessEditor | undefined }
  readonly messages: string[]
  readonly statusBar: Map<string, { readonly text: string }>
  // Answers for quick picks (the label) and input boxes, in the order they are shown.
  readonly answers: string[]
  readonly prompts: unknown[]
}

export const startHeadlessHost = async (
  extensionsPath: string,
  workspaceFolder: string,
  settings: Readonly<Record<string, unknown>>,
): Promise<HeadlessHost> => {
  const { port1, port2 } = new MessageChannel()
  Object.assign(globalThis, {
    _VSCODE_FILE_ROOT: join(paths.compatExtensionDist, 'node'),
    _VSCODE_PACKAGE_JSON: { version: vscode.version },
    _VSCODE_PRODUCT_JSON: {
      applicationName: 'lvce-vscode-host',
      dataFolderName: '.lvce-vscode-host',
      nameLong: 'Lvce Editor',
      nameShort: 'Lvce Editor',
      urlProtocol: 'lvce',
      version: vscode.version,
    },
  })
  process.env.VSCODE_WILL_SEND_MESSAGE_PORT = '1'
  process.env.VSCODE_HANDLES_UNCAUGHT_ERRORS = 'true'
  process.argv.push('--skipWorkspaceStorageLock')
  // Electron's ports deliver events, Node's deliver the data.
  const electronPort = {
    close: () => port2.close(),
    on: (event: string, listener: (event: any) => void) => {
      port2.on(event, (data) => listener({ data, ports: [] }))
    },
    postMessage: (data: unknown) => port2.postMessage(data),
    start: () => port2.start(),
  }
  Object.assign(process, {
    parentPort: {
      on(event: string, listener: (event: any) => void) {
        if (event === 'message') {
          queueMicrotask(() => listener({ data: undefined, ports: [electronPort] }))
        }
      },
    },
  })
  const services: Record<string, (...args: any[]) => any> = createServices(extensionsPath)
  const editor: { active: HeadlessEditor | undefined } = { active: undefined }
  const messages: string[] = []
  const prompts: unknown[] = []
  const answers: string[] = []
  const statusBar = new Map<string, { readonly text: string }>()
  const bridge: Record<string, (...args: any[]) => any> = {
    applyEdits(uri: string, expected: string, edits: readonly OffsetEdit[]) {
      if (editor.active?.uri !== uri || editor.active.text !== expected) {
        return false
      }
      editor.active = { ...editor.active, text: applyOffsetEdits(expected, edits) }
      return true
    },
    getActiveEditor: () => editor.active,
    async openUri(uri: string) {
      const path = uri.startsWith('file://') ? decodeURIComponent(new URL(uri).pathname) : uri
      editor.active = { languageId: '', selections: [0, 0, 0, 0], text: await readFile(path, 'utf8'), uri }
    },
    readClipboard: () => '',
    removeStatusBarItem: (id: string) => statusBar.delete(id),
    save() {},
    setSelections(_uri: string, selections: readonly number[]) {
      if (editor.active) {
        editor.active = { ...editor.active, selections }
      }
    },
    setStatusBarItem: (id: string, item: { readonly text: string }) => statusBar.set(id, item),
    showMessage: (type: string, message: string) => messages.push(`${type}: ${message}`),
    showQuickInput(placeholder: string, value: string) {
      prompts.push({ placeholder, value })
      return answers.shift()
    },
    showQuickPick(items: readonly { readonly label: string }[], placeholder: string) {
      prompts.push({ items: items.map(({ label }) => label).slice(0, 40), placeholder })
      const answer = answers.shift()
      const index = items.findIndex(({ label }) => label === answer)
      return index === -1 ? undefined : index
    },
    writeClipboard: (text: string) => messages.push(`clipboard: ${text}`),
  }
  const port = {
    onmessage: null as ((event: { readonly data: unknown }) => void) | null,
    postMessage: (message: unknown) => port1.postMessage(message),
    start: () => port1.on('message', (data) => port.onmessage?.({ data })),
  }
  const creating = Session.create({
    bridge: async (method, ...args) => bridge[method](...args),
    hostPort: port,
    notifyDiagnosticsChanged() {},
    services: async (method, ...args) => services[method](...args),
    settings,
    showMessage: (type, message) => messages.push(`${type}: ${message}`),
    vscodeVersion: vscode.version,
    workspaceFolder,
  })
  await import(pathToFileURL(join(paths.compatExtensionDist, 'node/extensionHostProcess.js')).href)
  return { answers, editor, messages, prompts, session: await creating, statusBar }
}
