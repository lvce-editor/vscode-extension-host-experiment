# VS Code's own extension host in Lvce Editor

`src/host` of this repository is a hand-written `vscode` module (the _shim_). These
packages try the other way: VS Code's extension host runs **unmodified**, and a web worker
answers the calls that VS Code's workbench would answer.

```
Lvce Editor's renderer worker
  │  completions, hover, diagnostics, formatting (full text with each request)
  ▼
vscode-compat-bridge     isolated Lvce extension (web worker); no state
  │  rpc "web-worker-2"
  ▼
vscode-compat-worker     web worker: rpc connection, documents, editors, tabs, providers, diagnostics
  │  MessagePort                                        │  MessagePort
  │  VS Code's binary rpc protocol                      │  json-rpc
  ▼                                                     ▼
vscode-ext-host          Electron utility process     services: Electron utility process
  launcherMain.js          hands over the port          file system, file search, manifests,
  extensionHostProcess.js  VS Code, unmodified          state of extensions, report.json
  │
  └─ extensions from Open VSX, and their language servers
```

| Package                | Contents                                                                                                                       |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `vscode-ext-host`      | Downloads VS Code's source, bundles the host and its protocol, and starts it. Also the Node services of the worker.            |
| `vscode-compat-worker` | The `MainThread*` side of the protocol. Separate from Lvce Editor's `extension-host-worker`.                                   |
| `vscode-compat-bridge` | The Lvce extension `builtin.vscode-compat`: registers providers, starts the worker and the processes and connects their ports. |

## Running it

```sh
npm ci
npm run build:vscode-host         # dist/compat-extension: host, worker, extensions
npm run test:vscode-host          # the worker against a scripted host, with VS Code's protocol code
npm run prepare-app:vscode-host   # .tmp/app-vscode-host (patched Lvce Editor)
xvfb-run -a npm run e2e:vscode-host                             # filter: -- eslint
.tmp/app-vscode-host/usr/lib/lvce/lvce --no-sandbox <folder>    # try it
```

`--host=shim|vscode` of `scripts/prepareApp.ts` and `e2e/run.ts` selects the host (default:
`shim`). Each app contains one host, so both can exist next to each other. The shim and its
tests behave as before.

Settings of VS Code extensions go into Lvce Editor's `settings.json`:

```json
{ "editor.diagnostics": true, "vscodeCompat.settings": { "eslint.run": "onSave" } }
```

## The unmodified host

- Source: `microsoft/vscode` at commit `53e22f8aa5946d286eab3a97b26de88053d9d44e` (1.152.0),
  see `vscode-ext-host/scripts/vscodeVersion.ts`. The build fetches only `src` of this
  commit, checks the commit and that no file differs, and bundles
  `vs/workbench/api/node/extensionHostProcess.ts` with esbuild. No VS Code source is
  committed.
- Rpc ids depend on the order of declarations in `extHost.protocol.ts`. The worker's protocol
  code is therefore bundled from the same commit, in the same build.
- VS Code's MIT license (`LICENSE.txt`) and the licenses of the bundled npm packages
  (`ThirdPartyNotices.txt`) are next to the bundle.
- The launcher sets the environment that VS Code's main process would set. `@vscode/spdlog`
  is a native module that writes the host's log files. A small JavaScript module with the
  same functions takes its place (`vscode-ext-host/src/spdlog.ts`). Other native modules are
  optional and missing.

## The connection

This was the open question: Lvce Editor's released extension api connects a node process
only to the extension's own worker, not to a second worker. It works without a patch:

1. The bridge starts the compat worker with `createRpc`.
2. It creates a `MessageChannel` per node process and passes one end to
   `Extensions.createNodeRpcMessagePort`. This is what the api's `createNodeRpc` does
   internally. Lvce Editor starts the utility process and transfers the port to it.
3. It transfers the other end to the compat worker.
4. In the utility process, the launcher speaks Lvce Editor's start protocol, receives the
   port and gives it to the host as the first message of `process.parentPort`, which is where
   VS Code's host waits for it (`VSCODE_WILL_SEND_MESSAGE_PORT`).

`e2e/vscode-host/connection.ts` checks that the host is an Electron utility process and the
compat worker a dedicated web worker.

## Behaviour

- **Documents.** Lvce Editor sends the full text and no version with each request. The worker
  compares it with the last text, increases the version by one and sends the smallest
  change. This path is synchronous: the change is posted before the request that depends on
  it, also if requests overlap. If the user types while extensions are still starting, the
  request uses the newest text.
- **Startup.** The host gets the list of tabs before any request, even if it is empty. A
  document activates `onLanguage:<id>` and `onLanguage`. The first request of a language also
  waits for `onStartupFinished` extensions and until providers are registered.
- **Diagnostics.** Extensions publish diagnostics at any time, but Lvce Editor asks for
  them. The worker waits up to 5 seconds for an answer to a changed text. For later ones, it
  makes Lvce Editor ask again.
- **Closing and saving.** The bridge asks for the open editors once per second and closes the
  documents of the others. Saves come from Lvce Editor's file change event.
- **Missing methods.** A `MainThread*` method without an implementation fails with
  `<name> is not implemented by vscode-compat-worker`. Every call is counted. The worker writes the
  counts, errors, open documents and activated extensions to
  `$XDG_DATA_HOME/lvce-vscode-host/report.json`.

## Tested extensions

All from Open VSX, pinned by version and sha256 in `scripts/Config.ts`. The tests are in
`e2e/vscode-host` and run in the patched app in GitHub Actions. Lvce Editor's own language
features, ESLint and Prettier are disabled in them.

| Extension                             | Version        | Checked in the editor                                                             |
| ------------------------------------- | -------------- | --------------------------------------------------------------------------------- |
| `vscode.typescript-language-features` | 1.95.3         | completions, diagnostics, message in the hover                                    |
| `vscode.css-language-features`        | 1.95.3         | completions, hover                                                                |
| `redhat.vscode-yaml`                  | 2.1.2026121008 | schema diagnostics, message in the hover                                          |
| `ms-pyright.pyright`                  | 1.1.402        | diagnostics, completions                                                          |
| `DavidAnson.vscode-markdownlint`      | 0.63.1         | diagnostics, rule in the hover                                                    |
| `tamasfe.even-better-toml`            | 0.21.2         | diagnostics                                                                       |
| `dbaeumer.vscode-eslint`              | 3.0.34         | diagnostics with the workspace's ESLint and config                                |
| `bradlc.vscode-tailwindcss`           | 0.16.0         | class completions in HTML                                                         |
| `esbenp.prettier-vscode`              | 12.4.0         | Format Document with the workspace's `.prettierrc`                                |
| `Vue.volar`                           | 3.4.5          | completions in `<style>`; features that need its TypeScript plugin were not tried |

The other extensions of the shim's app, except Claude Code and Codex, are installed too, but
have no test here. Further tests:

- `latest-text`: types and asks for completions 25 times. A test extension answers with the
  line it sees and checks versions and changes. Nothing is requested twice.
- `document-events`: the events for a file that is opened, changed, saved and closed.
- `late-diagnostics`: diagnostics that are published later appear without an edit.
- `control-completions`, `control-diagnostics`: the same inputs without the new host give no
  results.

The tests use this repository's e2e runner. `@lvce-editor/test-with-playwright` 22.55.0
(`--electron --electron-path=<app>`) was tried first. It starts the app and can run such a
test, but these things are missing:

- Settings and `disabled-extensions.json` cannot be written before the app starts. This
  needed a wrapper script as `--electron-path`.
- All tests share one app, workspace and profile. In the trial, a TypeScript diagnostics test
  passed after 34 ms, because it saw the error of the CSS test before it.
- There is no video, and logs and the profile (with `report.json`) are not kept.

## Called but not implemented

From the reports of the e2e tests. The extensions work without them.

| Method                                                                       | Called by               | Effect                               |
| ---------------------------------------------------------------------------- | ----------------------- | ------------------------------------ |
| `MainThreadTextEditors.$trySetOptions`                                       | EditorConfig            | indentation settings are not applied |
| `MainThreadTask.$registerTaskProvider`                                       | TypeScript (and others) | no tasks                             |
| `MainThreadWebviewPanels.$createWebviewPanel`, `MainThreadWebviews.$setHtml` | Vue                     | its welcome page is not shown        |

Calls that succeed although nothing is shown, such as status bar entries, progress, output
channels and decoration types, are listed in `vscode-compat-worker/src/AcceptedMethods.ts`
and counted separately.

## Known gaps

- Extensions learn about an edit with the next request for the file, not at once. Undo, redo and
  reloads from disk are ordinary changes to them. A save event can carry an older text if no
  request followed the last edit.
- If Lvce Editor's requests arrive in another order than they were made, the document goes back
  to the older text until the next request. Each result still belongs to the text of its request.
- A closed file is noticed after up to one second. Only the active editor is visible to
  extensions, without its real selection and scroll position.
- Completions insert plain text. Snippet placeholders, `additionalTextEdits` (auto imports),
  commands and resolved details are missing.
- Lvce Editor shows notifications of extensions without buttons, so extensions see each message
  as dismissed.
- Definitions, references, rename, code actions, semantic tokens and so on are registered and
  counted, but not connected to Lvce Editor. Webviews, tasks, debugging, terminals, SCM and
  tree views are not implemented.
- File events come only from Lvce Editor's own file change event. Watchers for files outside of
  the workspace do not fire.
- Extension settings are read once, when the host starts.
- A host that crashes is not restarted. Requests then fail after 10 seconds each, until Lvce
  Editor is restarted.
- Formatting assumes two spaces when the formatter has no configuration of its own.
- Even Better TOML's schema support is off, for the same reason as in the shim.
- Linux x64 only, as for the shim.

## What Lvce Editor would need

No Lvce Editor code is patched for this host. The app gets only the changes that the shim's
app has too: its own application name and the registered static files. For full support, the
extension api would need:

1. Document events for open, incremental change, save and close, with versions and in one
   order with the provider requests. This would replace the text comparison and the polling.
2. A way to publish diagnostics. The worker now calls `Editor.updateDiagnosticsAll`.
3. A public way to connect a node process to another worker. The bridge uses the internal
   `Extensions.createNodeRpcMessagePort`.
4. The active editor's selection and visible range, and events for them.
5. Completion items with snippets, additional edits, `filterText` and resolve, and results
   merged from several providers.
6. Notifications with buttons that return the user's choice.
7. Providers for all languages. The manifest now lists each language.
