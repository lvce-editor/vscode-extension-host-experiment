// Static report for the recorded e2e videos: a results.json file and an
// index.html page that plays each test's recording next to its pass/fail status.
export interface E2eResult {
  readonly name: string
  readonly status: 'passed' | 'failed'
  readonly durationMs: number
  readonly error?: string
  // Why the first try failed, if the test needed a second one.
  readonly firstError?: string
  // File name of the recording, relative to the report directory, if one was saved.
  readonly video?: string
}

const escapeHtml = (text: string): string => {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

export const renderIndex = (results: readonly E2eResult[]): string => {
  const passed = results.filter((result) => result.status === 'passed').length
  const items = results
    .map((result) => {
      const video = result.video
        ? `<video controls preload="metadata" width="960" src="${escapeHtml(result.video)}"></video>`
        : '<p class="missing">No recording was saved for this test.</p>'
      const error = result.error ? `<pre class="error">${escapeHtml(result.error)}</pre>` : ''
      const firstError = result.firstError
        ? `<p>The first try failed:</p><pre class="error">${escapeHtml(result.firstError)}</pre>`
        : ''
      return `    <section class="${result.status}">
      <h2><span class="badge">${result.status === 'passed' ? 'Passed' : 'Failed'}</span> ${escapeHtml(result.name)}</h2>
      <p class="duration">${Math.round(result.durationMs)} ms</p>
      ${video}
      ${error}${firstError}
    </section>`
    })
    .join('\n')
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex" />
    <title>Lvce Editor VS Code extension host: e2e recordings</title>
    <style>
      body { font-family: system-ui, sans-serif; margin: 2rem; color: #1f1f1f; background: #fafafa; }
      h1 { font-size: 1.5rem; }
      section { margin-bottom: 2.5rem; }
      h2 { font-size: 1.1rem; }
      .badge { display: inline-block; padding: 0.1rem 0.5rem; border-radius: 4px; color: #fff; font-size: 0.85rem; }
      .passed .badge { background: #1a7f37; }
      .failed .badge { background: #cf222e; }
      .duration, .missing { color: #57606a; }
      .error { background: #fff0f0; padding: 0.75rem; overflow: auto; white-space: pre-wrap; }
      video { max-width: 100%; background: #000; }
    </style>
  </head>
  <body>
    <h1>e2e recordings: ${passed}/${results.length} passed</h1>
${items}
  </body>
</html>
`
}
