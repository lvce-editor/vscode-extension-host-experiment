import assert from 'node:assert/strict'
import { test } from 'node:test'
import { matchesGlob } from '../src/host/Glob.ts'

test('matches double star patterns', () => {
  assert.equal(matchesGlob('**/*.html', '/workspace/src/index.html'), true)
  assert.equal(matchesGlob('**/*.html', '/workspace/src/index.css'), false)
})

test('matches alternatives', () => {
  assert.equal(matchesGlob('**/*.{ts,tsx}', '/a/b.tsx'), true)
  assert.equal(matchesGlob('**/*.{ts,tsx}', '/a/b.js'), false)
})

test('matches basenames for patterns without a slash', () => {
  assert.equal(matchesGlob('tsconfig.*.json', '/a/tsconfig.base.json'), true)
  assert.equal(matchesGlob('tsconfig.*.json', '/a/package.json'), false)
})
