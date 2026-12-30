import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderIndex } from '../e2e/VideoReport.ts'

test('renders a playable video and pass badge for each recorded test', () => {
  const html = renderIndex([{ durationMs: 1234.4, name: 'css completions', status: 'passed', video: 'css.webm' }])
  assert.match(html, /<video controls preload="metadata" width="960" src="css.webm">/)
  assert.match(html, /<span class="badge">Passed<\/span> css completions/)
  assert.match(html, /1234 ms/)
  assert.match(html, /1\/1 passed/)
})

test('asks search engines not to index the report page', () => {
  const html = renderIndex([])
  assert.match(html, /<head>[\s\S]*<meta name="robots" content="noindex" \/>[\s\S]*<\/head>/)
})

test('marks failed tests and keeps their recording', () => {
  const html = renderIndex([
    { durationMs: 10, error: 'Error: boom', name: 'html completions', status: 'failed', video: 'html.webm' },
  ])
  assert.match(html, /<span class="badge">Failed<\/span> html completions/)
  assert.match(html, /<pre class="error">Error: boom<\/pre>/)
  assert.match(html, /src="html.webm"/)
  assert.match(html, /0\/1 passed/)
})

test('escapes test names and errors and handles a missing recording', () => {
  const html = renderIndex([{ durationMs: 1, error: '<script>alert("x")</script>', name: 'a & <b>', status: 'failed' }])
  assert.match(html, /a &amp; &lt;b&gt;/)
  assert.match(html, /&lt;script&gt;alert\(&quot;x&quot;\)&lt;\/script&gt;/)
  assert.doesNotMatch(html, /<script>/)
  assert.match(html, /No recording was saved for this test/)
})

test('shows why the first try failed if a test needed a second one', () => {
  const html = renderIndex([{ durationMs: 1, firstError: 'Error: <lost key>', name: 'a', status: 'passed' }])
  assert.match(html, /<span class="badge">Passed<\/span> a/)
  assert.match(html, /The first try failed:<\/p><pre class="error">Error: &lt;lost key&gt;<\/pre>/)
})
