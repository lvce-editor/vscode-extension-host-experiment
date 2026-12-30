// window.showQuickPick, showInputBox, createQuickPick and createInputBox with Lvce
// Editor's quick pick, which shows one list or one text field and returns the answer.
import type { Methods } from '../../vscode-ext-host/protocol/index.js'
import type { Invoke } from './Handlers.ts'

interface Item {
  readonly description?: string
  readonly detail?: string
  readonly handle?: number
  readonly label: string
  readonly type?: 'item' | 'separator'
}

interface QuickInputState extends Readonly<Record<string, any>> {
  readonly id: number
}

// Icons in labels, for example "$(gear) Settings", have no counterpart.
const removeIcons = (label: string): string => label.replaceAll(/\$\([\w~-]+\)\s*/g, '').trim()

export const createQuickInputHandlers = (editor: Invoke, host: Methods): Methods => {
  const pending = new Map<number, PromiseWithResolvers<readonly Item[]>>()
  const inputs = new Map<number, QuickInputState>()

  const getItems = (instance: number): PromiseWithResolvers<readonly Item[]> => {
    const existing = pending.get(instance)
    if (existing) {
      return existing
    }
    const items = Promise.withResolvers<readonly Item[]>()
    pending.set(instance, items)
    return items
  }

  const pick = async (items: readonly Item[], placeholder: string): Promise<number | undefined> => {
    const choices = items.filter((item) => item.type !== 'separator')
    const index = await editor(
      'showQuickPick',
      choices.map((item) => ({
        description: removeIcons(item.description ?? item.detail ?? ''),
        label: removeIcons(item.label),
      })),
      placeholder,
    )
    return typeof index === 'number' ? choices[index]?.handle : undefined
  }

  const run = async (id: number): Promise<void> => {
    const state = inputs.get(id)!
    if (state.type === 'inputBox') {
      const value = await editor('showQuickInput', state.placeholder || state.prompt || state.title || '', state.value)
      if (value !== undefined) {
        await host.$onDidChangeValue(id, value)
        await host.$onDidAccept(id)
      }
    } else {
      const handle = await pick(state.items ?? [], state.placeholder || state.title || '')
      if (handle !== undefined) {
        await host.$onDidChangeActive(id, [handle])
        await host.$onDidChangeSelection(id, [handle])
        await host.$onDidAccept(id)
      }
    }
    if (inputs.has(id)) {
      inputs.set(id, { ...inputs.get(id)!, visible: false })
      await host.$onDidHide(id)
    }
  }

  return {
    async $createOrUpdate(params: QuickInputState) {
      const previous = inputs.get(params.id)
      inputs.set(params.id, { ...previous, ...params })
      const isReady = (state: QuickInputState | undefined): boolean =>
        Boolean(state?.visible && (state.type === 'inputBox' || state.items?.length > 0))
      if (isReady(inputs.get(params.id)) && !isReady(previous)) {
        void run(params.id).catch((error) => console.error(`[vscode-compat] quick input failed: ${error}`))
      }
    },
    $dispose(id: number) {
      inputs.delete(id)
    },
    async $input(options: any): Promise<string | undefined> {
      for (;;) {
        const value = await editor(
          'showQuickInput',
          options?.placeHolder || options?.prompt || options?.title || '',
          options?.value,
        )
        if (value === undefined) {
          return undefined
        }
        const problem = await host.$validateInput(value)
        if (!problem) {
          return value
        }
        await editor('showMessage', 'error', typeof problem === 'string' ? problem : problem.content)
      }
    },
    $setError(instance: number) {
      getItems(instance).resolve([])
    },
    $setItems(instance: number, items: readonly Item[]) {
      getItems(instance).resolve(items)
    },
    // The host sends the items separately, before or after this call.
    async $show(instance: number, options: any): Promise<number | readonly number[] | undefined> {
      const items = await getItems(instance).promise
      pending.delete(instance)
      const handle = await pick(items, options?.placeHolder || options?.title || '')
      if (handle === undefined) {
        return undefined
      }
      return options?.canPickMany ? [handle] : handle
    },
  }
}
