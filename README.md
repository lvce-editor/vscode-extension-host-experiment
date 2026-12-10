# vscode-extension-host-experiment

Experiment: can Lvce Editor run VS Code extensions? This repository builds an
experimental Lvce Editor application with a Node-based, VS Code-compatible
extension host (similar in spirit to Eclipse Theia's VS Code extension
support) and tests it with VS Code's own HTML, CSS and TypeScript language
extensions.

## Result

Yes, at least for language extensions. Unmodified builds of VS Code's
`html-language-features`, `css-language-features` and
`typescript-language-features` (1.95.3, from Open VSX) run in the experimental
host. Inside the patched Lvce Editor they provide:

| Feature     | HTML | CSS | TypeScript |
| ----------- | ---- | --- | ---------- |
| Completions | yes  | yes | yes        |
| Diagnostics | n/a  | yes | yes        |
| Hover       | yes  | yes | yes        |

Lvce Editor's own HTML, CSS and TypeScript extensions are disabled in these
tests. A control test also disables the experimental host and checks that no
HTML completions remain. This shows the completions come from the VS Code
extension.

Hover is covered by the Node-level integration test (TypeScript), not yet by
an e2e test. None of the three extensions touched a `vscode` API that the shim lacks; the
integration test checks that the list of missing APIs stays empty.

## How it works

```
Lvce Editor (renderer / extension host worker)
  └─ builtin.vscode-extension-host           src/bridge/bridgeMain.ts
       registers Lvce completion, diagnostic and hover providers
       └─ createNodeRpc({ id: 'vscode-extension-host' })   (rpc type "node-process")
            └─ Node process (Electron utility process)    src/node/vscodeExtensionHostMain.ts
                 └─ ExtensionHost + `vscode` module shim  src/host/*
                      └─ VS Code extensions (vscode-extensions/<id>)
                           └─ language servers / tsserver, forked as Node processes
```

- **Bridge extension**: a regular, isolated Lvce Editor extension. It registers
  providers for `html`, `css`, `typescript` and `javascript`. Each request
  sends the document uri, language id, text and offset to the Node process.
- **Node extension host**: `src/host/ExtensionHost.ts` scans VS Code extensions
  (`package.json`, `package.nls.json`) and activates them on
  `onLanguage:<id>`, `*`, `onStartupFinished` and `workspaceContains:`.
  It also implements the `vscode` API and resolves `require('vscode')` through
  a `Module._load` hook.
- **Conversion**: `src/host/LanguageFeatures.ts` converts between Lvce
  offsets/row-column indices and VS Code positions. Snippet completions are
  reduced to plain text. Diagnostics published through
  `DiagnosticCollection.set` are awaited until they stop changing.

### Implemented `vscode` API surface

- Types: `Uri` (based on `vscode-uri`), `Position`, `Range`, `Selection`,
  `Disposable`, `EventEmitter`, `CancellationTokenSource`, `TextEdit`,
  `WorkspaceEdit`, `SnippetString`, `MarkdownString`, `CompletionItem`/`List`,
  `Diagnostic` and related types, `Hover`, symbols, code actions, code lenses,
  colors, folding ranges, semantic tokens, call/type hierarchy, inlay hints,
  `TabInput*`, `FileSystemError` and the enums used by the extensions.
- `workspace`: text documents and their events, `getConfiguration`, which
  merges `contributes.configuration` defaults with settings, `fs` on the local
  file system, workspace folders, and stub file watchers, tasks and content
  providers.
- `languages`: all `register*Provider` functions, `createDiagnosticCollection`,
  `getDiagnostics`, `match` (document selectors with language, scheme and
  glob pattern), `createLanguageStatusItem` and `setLanguageConfiguration`.
- `window`: log output channels, messages (logged), tab groups and visible
  editors derived from open documents, status bar items and progress.
- `commands`, `env`, `extensions`, `l10n`, plus stub `chat`,
  `authentication`, `tasks` and `debug` namespaces.

Unknown members of the API namespaces are logged as missing and replaced with
no-op stubs, so further extensions show which APIs they still need. Bundled
extensions often copy the module's own properties (`__importStar`). For those,
missing members are `undefined` rather than stubs, so commonly used enums are
defined explicitly.

### Building the application

`npm run prepare-app` downloads the pinned Lvce Editor release
(`lvce-v0.129.12_amd64.deb`, verified by sha256) and unpacks it with
`dpkg-deb`. It then applies checked string replacements (`scripts/Patches.ts`).
Each patch must match the expected number of times, otherwise the build fails:

1. `applicationName` `lvce` → `lvce-vscode-experiment` in the main process
   bundle, the shared process sources and the shared process startup bundle.
   The experimental app then uses its own settings, extensions and state
   directories and does not touch a real Lvce Editor profile.
2. `productName` → `Lvce Editor (VS Code Extension Host Experiment)`.
3. `resources/app/config.json`: the packaged app serves only static files
   listed there. The bridge's `extension.json`, `package.json` and
   `dist/bridgeMain.js` are added with the same headers as the builtin git
   extension. Without this patch the extension worker fails with
   `Worker Launch Error`.

The bridge, with its VS Code extensions, is copied into
`resources/app/static/<commit>/extensions/builtin.vscode-extension-host`.
Builtin extensions are found by scanning that directory, so no further
registration is needed.

## Usage

```sh
npm ci
npm run type-check && npm run lint && npm test
npm run build              # dist/extension, downloads the VS Code extensions
npm run test:integration   # VS Code extensions in the Node host, without Lvce
npm run prepare-app        # .tmp/app (patched Lvce Editor)
xvfb-run -a npm run e2e    # Electron e2e tests (filter: npm run e2e -- css)
.tmp/app/usr/lib/lvce/lvce --no-sandbox <folder>   # try it
```

The e2e tests (`e2e/src`) launch the patched app with Playwright. Each test
uses an isolated profile (separate XDG directories and Chromium user data
directory) and writes `disabled-extensions.json` to turn off Lvce Editor's
own language features. On failure, screenshots, DOM and process logs are
written to `.tmp/e2e-artifacts`. CI runs all of this on `ubuntu-24.04`.

With `E2E_RECORD_VIDEO=1` (set in CI), each test is also recorded to
`.tmp/e2e-videos/<test>.webm`, next to `results.json` and an `index.html` page
that plays every recording with its pass/fail status. Recording is off by
default, so local runs are unchanged. Recording needs Playwright's ffmpeg
binary (`npx playwright install ffmpeg`), which CI installs first. On pushes to `main`, CI publishes these
recordings, including those of failing runs, to GitHub Pages at
https://lvce-editor.github.io/vscode-extension-host-experiment/.

## Limitations and blockers for fuller support

- **Linux x64 only.** The build patches the `.deb`; macOS (`.dmg`) and
  Windows (installer) releases would need their own unpacking.
- **No incremental sync.** Each request sends the full document text, so
  extensions see a full-document change every time. Diagnostics are pulled
  when Lvce Editor asks for them instead of being pushed.
- **Plain-text snippets.** Lvce completions insert plain text, so snippet tab
  stops and placeholders are lost. `additionalTextEdits` (auto imports),
  `command` and resolve (`resolveCompletionItem`) are not forwarded.
- **Features beyond completion, diagnostics and hover** (definition,
  references, rename, formatting, code actions, signature help, semantic
  tokens, document symbols and so on) are registered in the shim but not yet
  bridged to Lvce providers. Each needs a small converter and a manifest entry.
- **Webviews, custom editors, notebooks, debug adapters, SCM, tasks, terminals,
  tree views and authentication** are stubbed only. Extensions that depend on
  them (for example GitLens or Jupyter) would need real implementations
  backed by Lvce Editor's equivalents.
- **No UI for extension contributions** (commands in the palette, menus,
  keybindings, settings UI, themes, grammars, snippets). Lvce Editor's own
  manifest format would need a translation layer for `contributes`.
- **Marketplace.** The extensions are downloaded from Open VSX at build time.
  The Microsoft Marketplace terms only allow its use from Microsoft products.
- **Process model.** All VS Code extensions share one Node process, like VS
  Code's extension host. They have full Node access, with no sandboxing.

## Pinned inputs

See `scripts/Config.ts`: Lvce Editor `v0.129.12`, and
`vscode.{html,css,typescript}-language-features@1.95.3` from Open VSX (built
from the MIT-licensed Code - OSS sources). All are verified by sha256 and none
are committed to this repository.
