import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createQuickInputHandlers } from '../packages/vscode-compat-worker/src/QuickInput.ts'
import { getStatusBarText, StatusBar } from '../packages/vscode-compat-worker/src/StatusBar.ts'

const setup = (answers: Record<string, readonly unknown[]>, problems: readonly (string | undefined)[] = []) => {
  const calls: (readonly unknown[])[] = []
  const events: (readonly unknown[])[] = []
  const remaining = Object.fromEntries(Object.entries(answers).map(([name, values]) => [name, [...values]]))
  const validation = [...problems]
  const editor = async (method: string, ...args: readonly unknown[]) => {
    calls.push([method, ...args])
    return remaining[method]?.shift()
  }
  const host = new Proxy(
    {},
    {
      get:
        (_target, name) =>
        async (...args: readonly unknown[]) => {
          if (name === '$validateInput') {
            return validation.shift()
          }
          events.push([name, ...args])
          return undefined
        },
    },
  ) as any
  return { calls, events, handlers: createQuickInputHandlers(editor, host) }
}

test('returns the handle of the chosen item', async () => {
  const { calls, handlers } = setup({ showQuickPick: [1] })
  const result = handlers.$show(1, { placeHolder: 'Choose' })
  handlers.$setItems(1, [
    { handle: 0, label: '$(gear) First' },
    { label: 'Group', type: 'separator' },
    { description: 'more', handle: 2, label: 'Second' },
  ])
  assert.equal(await result, 2)
  assert.deepEqual(calls, [
    [
      'showQuickPick',
      [
        { description: '', label: 'First' },
        { description: 'more', label: 'Second' },
      ],
      'Choose',
    ],
  ])
})

test('returns nothing if no item was chosen', async () => {
  const { handlers } = setup({})
  handlers.$setItems(1, [{ handle: 0, label: 'First' }])
  assert.equal(await handlers.$show(1, {}), undefined)
})

test('asks again until the input is valid', async () => {
  const { calls, handlers } = setup({ showQuickInput: ['a', '1'] }, ['not a number', undefined])
  assert.equal(await handlers.$input({ prompt: 'Number' }), '1')
  assert.deepEqual(calls[1], ['showMessage', 'error', 'not a number'])
})

test('sends the events of a quick pick that an extension created', async () => {
  const { events, handlers } = setup({ showQuickPick: [0] })
  await handlers.$createOrUpdate({ id: 3, type: 'quickPick', visible: true })
  assert.deepEqual(events, [])
  await handlers.$createOrUpdate({ id: 3, items: [{ handle: 7, label: 'A' }] })
  await new Promise((resolve) => setTimeout(resolve, 10))
  assert.deepEqual(events, [
    ['$onDidChangeActive', 3, [7]],
    ['$onDidChangeSelection', 3, [7]],
    ['$onDidAccept', 3],
    ['$onDidHide', 3],
  ])
})

test('shows status bar entries without icons', async () => {
  const calls: (readonly unknown[])[] = []
  const statusBar = new StatusBar(async (...args) => {
    calls.push(args)
  })
  statusBar.set('a', { command: 'x', name: 'Name', text: '$(sync~spin) Running' })
  statusBar.set('b', { name: 'Name', text: '$(check)', tooltip: { value: 'Tooltip' } })
  statusBar.remove('a')
  await new Promise((resolve) => setTimeout(resolve, 10))
  assert.deepEqual(calls, [
    ['setStatusBarItem', 'a', { command: 'x', name: 'Name', text: 'Running', title: 'Name' }],
    ['setStatusBarItem', 'b', { command: undefined, name: 'Name', text: 'Name', title: 'Tooltip' }],
    ['removeStatusBarItem', 'a'],
  ])
  assert.equal(getStatusBarText('a $(b) c'), 'a  c')
})
