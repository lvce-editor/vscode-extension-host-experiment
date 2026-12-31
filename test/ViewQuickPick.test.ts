import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getViewQuickPickItems } from '../src/bridge/viewQuickPick.ts'

test('views with the same name get distinct descriptions', () => {
  // Like the Claude Code and Codex contributions: one extension, two views named
  // the same, each in its own container with a mutually exclusive `when` clause.
  const items = getViewQuickPickItems([
    { extensionId: 'Anthropic.claude-code', id: 'claudeVSCodeSidebar', name: 'Claude Code' },
    { extensionId: 'Anthropic.claude-code', id: 'claudeVSCodeSidebarSecondary', name: 'Claude Code' },
    { extensionId: 'openai.chatgpt', id: 'chatgpt.sidebarView', name: 'Codex' },
    { extensionId: 'openai.chatgpt', id: 'chatgpt.sidebarSecondaryView', name: 'Codex' },
  ])
  assert.deepEqual(items, [
    {
      description: 'Anthropic.claude-code (claudeVSCodeSidebar)',
      label: 'Claude Code',
      value: 'claudeVSCodeSidebar',
    },
    {
      description: 'Anthropic.claude-code (claudeVSCodeSidebarSecondary)',
      label: 'Claude Code',
      value: 'claudeVSCodeSidebarSecondary',
    },
    { description: 'openai.chatgpt (chatgpt.sidebarView)', label: 'Codex', value: 'chatgpt.sidebarView' },
    {
      description: 'openai.chatgpt (chatgpt.sidebarSecondaryView)',
      label: 'Codex',
      value: 'chatgpt.sidebarSecondaryView',
    },
  ])
  const descriptions = new Set(items.map((item) => `${item.label}\n${item.description}`))
  assert.equal(descriptions.size, items.length)
})
