# vscode-extension-host-experiment

Experiment: can Lvce Editor run VS Code extensions? This repository builds an
experimental Lvce Editor application with a Node-based, VS Code-compatible
extension host (similar in spirit to Eclipse Theia's VS Code extension
support) and tests it with 16 unmodified VS Code extensions: VS Code's own
language extensions, popular third-party extensions from Open VSX, and the
Claude Code and Codex AI coding agents, whose chat UIs are webviews.

There are two hosts:

- **Shim** (default): a hand-written `vscode` module, described in this document.
- **VS Code's own extension host**, unmodified, with a web worker that answers its calls.
  See [packages/README.md](packages/README.md) for its architecture, tested extensions and
  gaps. 52 popular extensions have 10 to 20 e2e tests each with it, one GitHub Actions job per
  extension, without network. `--host=vscode` selects it (`npm run prepare-app:vscode-host`, `npm run e2e:vscode-host`).

## Result

Yes, at least for language extensions. Unmodified builds of VS Code's
`html-language-features`, `css-language-features` and
`typescript-language-features` (1.95.3, from Open VSX) run in the experimental
host. Inside the patched Lvce Editor they provide:

| Feature     | HTML | CSS, SCSS, Less | TypeScript, TSX | JavaScript |
| ----------- | ---- | --------------- | --------------- | ---------- |
| Completions | yes  | yes             | yes             | yes        |
| Diagnostics | n/a  | yes             | yes             | yes        |
| Hover       | yes  | yes             | yes             | yes        |

Lvce Editor's own HTML, CSS, TypeScript and JSON extensions are disabled in
these tests. A control test also disables the experimental host and checks
that no HTML completions remain. This shows the completions come from the VS
Code extension.

To check compatibility more broadly, eleven further extensions run in the same
host. Each is covered by e2e tests in the patched Lvce Editor (`e2e/src`) and a
Node-level integration test (`test/integration`).

| Extension                            | Version        | Language     |
| ------------------------------------ | -------------- | ------------ |
| `vscode.json-language-features`      | 1.95.3         | json, jsonc  |
| `vscode.php-language-features`       | 1.95.3         | php          |
| `vscode.emmet`                       | 1.95.3         | html         |
| `redhat.vscode-yaml`                 | 2.1.2026121008 | yaml         |
| `DavidAnson.vscode-markdownlint`     | 0.63.1         | markdown     |
| `ms-pyright.pyright`                 | 1.1.402        | python       |
| `tamasfe.even-better-toml`           | 0.21.2         | toml         |
| `mads-hartmann.bash-ide-vscode`      | 1.43.2         | shellscript  |
| `EditorConfig.EditorConfig`          | 0.18.2         | editorconfig |
| `christian-kohler.path-intellisense` | 2.8.0          | any (`*`)    |
| `bierner.emojisense`                 | 0.10.0         | markdown     |

The e2e tests check these capabilities. Each one asserts what the editor shows:
completion items (and inserted text), diagnostics, or hover text.

| Extension                   | Completions                                                        | Diagnostics                                                    | Hover                                     |
| --------------------------- | ------------------------------------------------------------------ | -------------------------------------------------------------- | ----------------------------------------- |
| HTML                        | elements, attributes, `aria-*`, attribute values, CSS in `<style>` | n/a                                                            | element description                       |
| CSS                         | properties, values, named colors                                   | syntax error, unknown property (warning and message)           | property description, selector            |
| CSS for SCSS and Less       | nested properties                                                  | syntax errors                                                  | property description                      |
| TypeScript, TSX, JavaScript | members (string, array)                                            | type errors, cross-file import, undefined name, `// @ts-check` | inferred types, function signature, JSDoc |
| JSON                        | `$schema` properties                                               | syntax error, comments, schema type (with message), jsonc      | `$schema` description                     |
| PHP                         | functions, keywords                                                |                                                                | function documentation                    |
| Emmet                       | `lorem`, `lorem3` (inserted)                                       |                                                                |                                           |
| YAML                        | `$schema` properties                                               | duplicate key, syntax error, schema type (with message)        | `$schema` description                     |
| markdownlint                |                                                                    | `MD001`, `MD009`, `MD012`, `MD034` (rule checked in the hover) |                                           |
| Pyright                     | module members                                                     | type error, undefined name (with message), argument type       | function signature                        |
| Even Better TOML            |                                                                    | conflicting keys, syntax error                                 |                                           |
| Bash IDE                    | builtins, variables, functions                                     |                                                                | function declaration, builtin help        |
| EditorConfig                | properties, values                                                 |                                                                |                                           |
| Path Intellisense           | file names in yaml and json strings                                |                                                                |                                           |
| Emojisense                  | emoji (inserted), markdown shortcodes (inserted)                   |                                                                |                                           |

They cover different extension architectures: language clients with Node
language servers (JSON, YAML, Pyright, Bash IDE, a Rust/WebAssembly server
for TOML), providers implemented in the extension itself (PHP, Emmet,
EditorConfig, Path Intellisense, Emojisense) and diagnostics computed in the
extension (markdownlint). Lvce Editor does not know PHP, so the bridge
contributes the `php` language.

Making them work needed these changes to the host:

- **Implicit activation events.** Like VS Code, `contributes.languages` and
  `contributes.commands` imply `onLanguage:<id>` and `onCommand:<id>`, and a
  bare `onLanguage` matches every language. Even Better TOML and Emmet rely on
  this.
- **Waiting for late providers.** Some providers are registered shortly after
  a document opens (TypeScript). Generic providers for `*` (Path
  Intellisense) are registered at startup. Requests for a newly opened
  document therefore wait until registrations have not changed for 250 ms.
- **Extension processes.** Not every extension stops its language server in
  `deactivate` (Even Better TOML). The host records processes that
  extensions start and ends them when it is disposed, like VS Code does
  when it ends its extension host process.
- `workspace.asRelativePath` and `vscode.CustomExecution`.
- Even Better TOML 0.21.2 cannot decode the current schema catalog. It then
  publishes no diagnostics at all, so the host defaults
  `evenBetterToml.schema.enabled` to `false`.
- **Telemetry is off.** The host reports `env.isTelemetryEnabled` as false
  and defaults `telemetry.telemetryLevel` to `off`, as VS Code does when
  telemetry is turned off. Otherwise the YAML extension shows a telemetry
  opt-in prompt on first start and schedules a retry every 24 hours. That
  timer kept the integration test process alive. The integration test uses a
  fresh storage directory and reports any timer, worker or process that is
  still alive after dispose.

Language servers can answer the first request before they have analyzed the
document (Bash IDE), as in VS Code. The e2e tests therefore reopen the
completion list until the expected item appears.

The hover e2e tests move the cursor with the keyboard and open the hover
with Ctrl+H (`Editor.showHover`), so they do not depend on mouse timing.
Lvce Editor also shows diagnostics in the hover, which lets diagnostic tests
check the message. Emmet asks for document symbols in TSX files
(`vscode.executeDocumentSymbolProvider`), so the host implements that command
with the registered symbol providers. None of the extensions touched any other
`vscode` API that the shim lacks; the integration test checks that the list of
missing APIs stays empty.

## Claude Code and Codex

Anthropic's Claude Code and OpenAI's Codex extensions run unmodified. Both are
published on Open VSX by their vendors under their own proprietary licenses; the
build downloads them like the other extensions and they are never committed.
They bundle a native CLI (`claude`, `codex`), so the linux-x64 builds are pinned:

| Extension               | Version        | Target platform | sha256                                                             |
| ----------------------- | -------------- | --------------- | ------------------------------------------------------------------ |
| `Anthropic.claude-code` | 2.1.354        | linux-x64       | `ae8c9ce3e20c4c7876125aa8f3d750a5f4ccecaa541e220714c5522a3faa0d64` |
| `openai.chatgpt`        | 26.51215.61830 | linux-x64       | `78068469ef6fb5b78a53064be3c2ee2165e6b6586be74db57bac145f98811a49` |

Both activate at startup. Claude Code starts its MCP server for the IDE
integration, and Codex starts its bundled `codex app-server`. Their chats are
webview views in their own view containers (see Webviews). **VS Code Extension
Host: Run Command** runs **Claude Code: Open in Side Bar** or **Open Codex
Sidebar**, and **VS Code Extension Host: Open View** lists the views directly.
The chat opens as a tab and shows the extension's own UI.
**Claude Code: Open in New Tab** opens Claude Code as a webview panel.

The e2e tests `e2e/src/claude-code-view.ts` and `e2e/src/codex-view.ts` open the
chats signed out and check the sign-in screens: "How do you want to sign in?"
for Claude Code and "Sign in with ChatGPT" for Codex. Both screens appear only
after the webview's requests (Claude Code's `init` request, Codex's RPC calls
for the account) have been answered by the extension. The tests also check that
the extension received the webview's messages. Each test uses its own
`CLAUDE_CONFIG_DIR` and `CODEX_HOME` and no API key environment variables, so
the user's real `~/.claude` and `~/.codex` are not used. The integration test
checks that both extensions activate, resolve their views and use no missing
API.

Running them needed these changes:

- **Webview views** (`registerWebviewViewProvider`) and the commands that VS
  Code generates for contributed views (`<view>.focus`,
  `workbench.view.extension.<container>`). Codex opens its chat with these.
  Like in VS Code, `contributes.views` implies `onView:<id>` activation.
- **Executable bits.** VS Code keeps the file modes of a `.vsix`; the build now
  does too (`scripts/Zip.ts`). Without them, Codex cannot start its CLI.
- **Ordered messages.** The webview frame sent each message in its own request,
  so messages could overtake each other. Codex's RPC protocol then failed with
  `no such export ID`. Messages are now sent in order, batched while a request
  is pending.
- **Binary messages.** Like VS Code, `postMessage` keeps `ArrayBuffer`s and
  typed arrays (`src/host/WebviewMessages.ts`). Codex streams response bodies to
  its webview as `Uint8Array`s.
- **Background.** Codex sets `color-scheme: dark` while it shows its logo.
  Chromium then paints an almost black canvas behind the page, also in VS Code.
  Here, a transparent dark page in a dark theme gets the editor's background
  instead (`getCanvasScript` in `src/host/WebviewTheme.ts`). Codex also removes
  its logo a few seconds before its sign-in page appears. That is the same in
  VS Code and is not changed here.
- **Theme.** Webviews get `--vscode-*` CSS variables with the colors of Lvce
  Editor's active color theme, and the `vscode-dark` or `vscode-light` body
  class that fits its background (`src/host/WebviewTheme.ts`). Colors that the
  Lvce theme does not define come from VS Code's default theme (Dark Modern or
  Light Modern), which is also used when the theme cannot be read.
  Webviews also get VS Code's default styles (text color and font, links, scroll
  bars and form controls). They are linked from the webview's own server in a
  cascade layer, so the extension's styles override them
  (`src/host/WebviewTheme.ts`).
- Stubs for APIs the extensions touch: terminal events (there are no
  terminals), `lm.isModelProxyAvailable` (false, as without Copilot),
  `chat.registerChatSessionItemProvider`, `window.registerUriHandler`,
  `window.registerCustomEditorProvider`, `env.onDidChangeShell`,
  `NotebookCellOutputItem.error`, and Codex's `_codex.microphone.available`
  command (false: no microphone).

Not covered yet: signing in, and therefore chatting. `env.openExternal` does
not open a browser and Lvce Editor does not pass `lvce://` URIs to extensions
(`registerUriHandler`), so the browser sign-in flows cannot complete. Codex's
**New Codex Agent** opens a custom editor, which is not shown (see
Limitations). Claude Code's diffs, terminal mode and session list were not
tried.

## Webviews

VS Code extensions can show webview panels (`window.createWebviewPanel`) in
Lvce Editor. A small local test extension,
`test/fixtures/vscode-extensions/webview-sample`, uses a panel like VS Code's
webview samples: a nonce-based Content Security Policy, a script, a style
sheet and an image loaded through `asWebviewUri`, and messages in both
directions. The e2e test `e2e/src/webview-panel.ts` runs its command from the
command palette and checks the rendered page, the loaded resources and two
message round trips. `test/Webviews.test.ts` checks the same in the Node host,
plus `setState`, html updates, dispose and the resource access checks.

Webview views (`window.registerWebviewViewProvider`, `contributes.views` with
`"type": "webview"`) use the same frames. Lvce Editor's side bar shows only its
own views, so a webview view opens as an editor tab instead, titled with the
view's name. `<view>.focus` or `workbench.view.extension.<container>` (as
extensions call them), or **VS Code Extension Host: Open View**, activates the
extension with `onView:<id>` and calls the provider's `resolveWebviewView`.
Focusing the view again reveals the same tab. `test/fixtures/vscode-extensions/webview-view-sample`
and `e2e/src/webview-view.ts` cover this with a small chat-like view.

Lvce Editor shows webviews that extensions declare in `extension.json`
(`webViews`). It opens one when a file that matches its selector is opened,
starts the webview's worker and connects it to the webview frame. VS Code
creates panels at runtime instead, so the bridge declares one webview for files
ending in `.vscode-webview`:

```
window.createWebviewPanel (Node host, src/host/Webviews.ts)
  ├─ writes <tmp>/<panel>/<title>.vscode-webview  {"url": "http://<random>.localhost:<port>/"}
  └─ window event "open" ─► bridge (waits for VscodeExtensionHost.waitForWindowEvents) ─► openUri
Lvce Editor opens the file in its webview vscode-extension-host.webview
  ├─ webview worker (src/bridge/webviewWorkerMain.ts) reads the file, sends the url to the frame
  └─ outer frame (src/webview/webviewHost.ts), like VS Code's webview host frame
       ├─ inner frame: the panel's html, served by the Node host
       │    with an injected acquireVsCodeApi() (postMessage, getState, setState)
       ├─ inner frame ◄─► outer frame: MessagePort
       └─ outer frame ◄─► Node host: server-sent events and POST requests
```

Like in VS Code, each panel's HTML runs in its own origin, inside a frame that
Lvce Editor isolates: a random subdomain of localhost
(`webview.cspSource` is `http://<random>.localhost:<port>`), which Chromium
resolves to the loopback address. Panels of different extensions therefore
cannot access each other's frames. The server listens on 127.0.0.1 only and
answers only the exact host of an open panel. It serves `asWebviewUri`
resources only from the panel's `localResourceRoots` (by default the
extension's directory and the workspace folder). The injected script reuses
the nonce of the page's own Content Security Policy, so it runs before the
extension's scripts.
`enableScripts` and `enableForms` set the inner frame's sandbox. Changing
`webview.html` reloads the inner frame, and messages posted before the page is
ready are delivered when it connects. `panel.reveal()` focuses the tab and
`panel.dispose()` closes it. Messages keep binary values and their order (see
Claude Code and Codex), and the page gets the colors of Lvce Editor's color
theme.

A panel's tab shows its `iconPath`, also when the extension changes it later
(`src/host/WebviewIcons.ts`). `{ light, dark }` icons follow the background of
Lvce Editor's color theme. A webview view's tab shows the icon of its view
container. As in VS Code, only the shape of that icon is used, drawn in the icon
color of the theme. Local images are sent as data urls. Without an icon, or with
a codicon (`$(name)`), the tab has the file icon of the icon theme. After a color
theme change, tab icons are updated when the next webview loads, like the
webviews' colors.

Lvce Editor does not show the commands of VS Code extensions. The bridge
therefore contributes **VS Code Extension Host: Run Command**, which lists the
commands from the extensions' `contributes.commands` and runs the selected one
(activating its extension with `onCommand:<id>` first).

## How it works

```
Lvce Editor (renderer / extension host worker)
  └─ builtin.vscode-extension-host           src/bridge/bridgeMain.ts
       registers Lvce completion, diagnostic and hover providers,
       the "Run Command" and "Open View" commands, and opens webviews (see Webviews)
       └─ createNodeRpc({ id: 'vscode-extension-host' })   (rpc type "node-process")
            └─ Node process (Electron utility process)    src/node/vscodeExtensionHostMain.ts
                 └─ ExtensionHost + `vscode` module shim  src/host/*
                      └─ VS Code extensions (vscode-extensions/<id>)
                           └─ language servers / tsserver, forked as Node processes
```

- **Bridge extension**: a regular, isolated Lvce Editor extension. It registers
  providers for the languages in `src/bridge/Languages.ts` (a unit test keeps
  `extension/extension.json` in sync). Each request sends the document uri,
  language id, text and offset to the Node process.
- **Node extension host**: `src/host/ExtensionHost.ts` scans VS Code extensions
  (`package.json`, `package.nls.json`) and activates them on
  `onLanguage:<id>` (explicit or implied by contributed languages),
  `onLanguage`, `*`, `onStartupFinished` and `workspaceContains:`.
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
  editors derived from open documents, status bar items, progress and webview
  panels (`createWebviewPanel`, see Webviews).
  Webview views (`registerWebviewViewProvider`) open as tabs. Panels are not
  restored (`registerWebviewPanelSerializer` is accepted), and custom editors
  (`registerCustomEditorProvider`) and URI handlers are accepted but not used.
- `commands`, `env`, `extensions`, `l10n`, plus stub `chat`,
  `authentication`, `tasks` and `debug` namespaces.

Unknown members of the API namespaces are logged as missing and replaced with
no-op stubs, so further extensions show which APIs they still need. Bundled
extensions often copy the module's own properties (`__importStar`). For those,
missing members are `undefined` rather than stubs, so commonly used enums are
defined explicitly.

### Building the application

`npm run prepare-app` downloads the pinned Lvce Editor release
(`lvce-v0.131.14_amd64.deb`, verified by sha256) and unpacks it with
`dpkg-deb`. It then applies checked string replacements (`scripts/Patches.ts`).
Each patch must match the expected number of times, otherwise the build fails:

1. `applicationName` `lvce` → `lvce-vscode-experiment` in the main process
   bundle, the shared process sources and the shared process startup bundle.
   The experimental app then uses its own settings, extensions and state
   directories and does not touch a real Lvce Editor profile.
2. `productName` → `Lvce Editor (VS Code Extension Host Experiment)`.
3. `resources/app/config.json`: the packaged app serves only static files
   listed there. The bridge's `extension.json`, `package.json`,
   `dist/bridgeMain.js` and `dist/webviewWorkerMain.js` are added with the
   same headers as the builtin git extension. Without this patch the extension
   worker fails with `Worker Launch Error`. The webview frame's files
   (`dist/webviewHost.js`, `media/webviewHost.css`) are served by Lvce
   Editor's webview protocol and need no registration.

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
- **Completion filtering.** Lvce Editor filters completions by the word
  before the cursor and only matches it at word boundaries of the label. VS
  Code filters by the text in the item's range and its `filterText`. Labels
  that start with punctuation are therefore hidden as soon as a word is typed,
  for example Emojisense's `::rocket` after `:rock` or Emmet's `ul>li`. The
  Lvce completion item format has no `filterText`.
- **Not working yet (found while writing e2e tests).** In `.tsx` files, JSX
  attribute completions (`<div classN`) return no items, although member
  completions, diagnostics and hover work. In HTML, `<script>` elements get no
  JavaScript completions from the HTML extension. No e2e test covers them and the
  cause is not investigated yet.
- **Hints look like errors.** Lvce Editor renders diagnostics that are not
  warnings, including hints, as errors.
- **Plain-text snippets.** Lvce completions insert plain text, so snippet tab
  stops and placeholders are lost. `additionalTextEdits` (auto imports),
  `command` and resolve (`resolveCompletionItem`) are not forwarded.
- **Features beyond completion, diagnostics and hover** (definition,
  references, rename, formatting, code actions, signature help, semantic
  tokens, document symbols and so on) are registered in the shim but not yet
  bridged to Lvce providers. Each needs a small converter and a manifest entry.
- **Webviews: no side bar, no custom editors.** Webview views open as editor
  tabs, because Lvce Editor's side bar views are virtual DOM views. Custom
  editors (`registerCustomEditorProvider`, for example Codex's conversation
  editor) are not shown: Lvce Editor's webview editors are declared
  statically. They could map to generated `webViews` entries with the editor's
  file selector. Panels and views are not restored after a restart
  (`registerWebviewPanelSerializer`, `onWebviewPanel`). The tab title comes
  from the file name when the webview opens; later `title` changes are not
  shown. Closing the tab in Lvce Editor does not dispose the panel or view,
  because the bridge is not notified. Extensions are not notified when the
  color theme changes, so an open webview keeps its colors until it loads
  again. Lvce Editor's webview frame is sandboxed without `allow-forms`, so
  forms cannot be submitted even with `enableForms`.
- **Notebooks, debug adapters, SCM, tasks, terminals, tree views and
  authentication** are stubbed only, and `env.openExternal` opens nothing.
  Extensions that depend on them (for example GitLens or Jupyter) would need
  real implementations backed by Lvce Editor's equivalents.
- **Little UI for extension contributions.** Commands can be run with **VS
  Code Extension Host: Run Command**, but menus, keybindings, the settings UI,
  themes, grammars and snippets are not translated. Lvce Editor's own manifest
  format would need a translation layer for `contributes`.
- **Marketplace.** The extensions are downloaded from Open VSX at build time.
  The Microsoft Marketplace terms only allow its use from Microsoft products.
- **Process model.** All VS Code extensions share one Node process, like VS
  Code's extension host. They have full Node access, with no sandboxing.

## Pinned inputs

See `scripts/Config.ts`: Lvce Editor `v0.131.14`, VS Code's
`vscode.{html,css,typescript,json,php}-language-features@1.95.3` and
`vscode.emmet@1.95.3` from Open VSX (built from the MIT-licensed Code - OSS
sources), the third-party extensions listed above, and the linux-x64 builds of
Claude Code and Codex. The app with VS Code's own host also uses ESLint, Tailwind
CSS IntelliSense, Prettier and Vue, and VS Code's source at a pinned commit
(`packages/vscode-ext-host/scripts/vscodeVersion.ts`). All downloads are verified by
sha256 and none are committed to this repository.
