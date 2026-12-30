// The documents, editors and tabs that the host knows. Lvce Editor sends the full
// text with every request and has no versions, so this compares texts, assigns
// versions and sends the difference.
//
// Ordering: every method that changes documents is synchronous. It updates the
// state and posts the message to the host before it returns, so a provider request
// that is sent afterwards can never overtake the change it depends on.
import type { Methods, UriComponents } from '../../vscode-ext-host/protocol/index.js'
import { createTextModel, getTextChange, type TextModel } from './TextModel.ts'

export interface LvceTextDocument {
  readonly uri: string
  readonly languageId: string
  readonly text: string
}

export interface OpenDocument {
  readonly uri: string
  readonly components: UriComponents
  readonly languageId: string
  readonly version: number
  readonly model: TextModel
  readonly isDirty: boolean
  // Documents that an extension opened have no editor and no tab.
  readonly hasEditor: boolean
}

export interface HostDocuments {
  readonly documentsAndEditors: Methods
  readonly documents: Methods
  readonly editorTabs: Methods
}

interface Options {
  readonly host: HostDocuments
  readonly parseUri: (uri: string) => UriComponents
}

// TabInputKind.TextInput
const textInput = 1

const getEditorId = (uri: string): string => `lvce-editor:${uri}`

const getLabel = (uri: string): string => decodeURIComponent(uri.slice(uri.lastIndexOf('/') + 1))

export class Documents {
  readonly #open = new Map<string, OpenDocument>()
  readonly #host: HostDocuments
  readonly #parseUri: (uri: string) => UriComponents
  #active: string | undefined

  constructor({ host, parseUri }: Options) {
    this.#host = host
    this.#parseUri = parseUri
  }

  get(uri: string): OpenDocument | undefined {
    return this.#open.get(uri)
  }

  getAll(): readonly OpenDocument[] {
    return [...this.#open.values()]
  }

  // VS Code extensions read the tabs at startup, so the list is sent even if it is empty.
  sendTabs(): void {
    const editors = this.getAll().filter((document) => document.hasEditor)
    this.#host.editorTabs.$acceptEditorTabModel([
      {
        groupId: 1,
        isActive: true,
        tabs: editors.map((document) => ({
          editorId: getEditorId(document.uri),
          id: `lvce-tab:${document.uri}`,
          input: { kind: textInput, uri: document.components },
          isActive: document.uri === this.#active,
          isDirty: document.isDirty,
          isPinned: false,
          isPreview: false,
          label: getLabel(document.uri),
        })),
        viewColumn: 0,
      },
    ])
  }

  // Makes the host's document equal to the given text: opens it, changes it, or does nothing.
  sync({ languageId, text, uri }: LvceTextDocument): OpenDocument {
    const current = this.#open.get(uri)
    if (!current) {
      return this.#add({ languageId, text, uri }, true)
    }
    let next = current
    if (current.languageId !== languageId) {
      next = { ...next, languageId }
      this.#host.documents.$acceptModelLanguageChanged(current.components, languageId)
    }
    if (current.model.text !== text) {
      const model = createTextModel(text)
      const change = getTextChange(current.model, model)
      if (change || model.eol !== current.model.eol) {
        next = { ...next, isDirty: true, version: current.version + 1 }
        const event = {
          changes: change ? [change] : [],
          detailedReason: undefined,
          eol: model.eol,
          isEolChange: model.eol !== current.model.eol,
          isFlush: false,
          isRedoing: false,
          isUndoing: false,
          versionId: next.version,
        }
        this.#host.documents.$acceptModelChanged(current.components, event, true)
      }
      next = { ...next, model }
    }
    if (!current.hasEditor) {
      next = { ...next, hasEditor: true }
      this.#open.set(uri, next)
      this.#activate(uri, true)
    }
    this.#open.set(uri, next)
    return next
  }

  // An extension opened a file (workspace.openTextDocument).
  openInBackground(document: LvceTextDocument): OpenDocument {
    return this.#open.get(document.uri) ?? this.#add(document, false)
  }

  setActive(uri: string): void {
    if (this.#active !== uri && this.#open.get(uri)?.hasEditor) {
      this.#activate(uri, false)
    }
  }

  // Lvce Editor wrote the file.
  save(uri: string): void {
    const document = this.#open.get(uri)
    if (!document) {
      return
    }
    this.#open.set(uri, { ...document, isDirty: false })
    this.#host.documents.$acceptModelSaved(document.components)
  }

  close(uri: string): void {
    const document = this.#open.get(uri)
    if (!document) {
      return
    }
    this.#open.delete(uri)
    const wasActive = this.#active === uri
    if (wasActive) {
      this.#active = undefined
    }
    this.sendTabs()
    // Editors go away together with their document, in one combined update.
    this.#host.documentsAndEditors.$acceptDocumentsAndEditorsDelta({
      removedDocuments: [document.components],
      ...(wasActive && { newActiveEditor: null, removedEditors: [getEditorId(uri)] }),
    })
  }

  // Closes the documents of editors that Lvce Editor no longer shows.
  retain(uris: readonly string[]): readonly string[] {
    const retained = new Set(uris)
    const closed = this.getAll().filter((document) => document.hasEditor && !retained.has(document.uri))
    for (const document of closed) {
      this.close(document.uri)
    }
    return closed.map((document) => document.uri)
  }

  #add({ languageId, text, uri }: LvceTextDocument, hasEditor: boolean): OpenDocument {
    const model = createTextModel(text)
    const document: OpenDocument = {
      components: this.#parseUri(uri),
      hasEditor,
      isDirty: false,
      languageId,
      model,
      uri,
      version: 1,
    }
    this.#open.set(uri, document)
    const added = {
      EOL: model.eol,
      encoding: 'utf8',
      isDirty: false,
      languageId,
      lines: model.lines,
      uri: document.components,
      versionId: 1,
    }
    if (hasEditor) {
      this.#activate(uri, true, [added])
    } else {
      this.#host.documentsAndEditors.$acceptDocumentsAndEditorsDelta({ addedDocuments: [added] })
    }
    return document
  }

  // Lvce Editor does not report which editors are visible, so only the active one is.
  #activate(uri: string, isNew: boolean, addedDocuments: readonly object[] = []): void {
    const previous = this.#active
    this.#active = uri
    if (isNew || previous !== uri) {
      this.sendTabs()
    }
    const start = { endColumn: 1, endLineNumber: 1, startColumn: 1, startLineNumber: 1 }
    this.#host.documentsAndEditors.$acceptDocumentsAndEditorsDelta({
      ...(addedDocuments.length > 0 && { addedDocuments }),
      ...(previous !== undefined && previous !== uri && { removedEditors: [getEditorId(previous)] }),
      addedEditors: [
        {
          documentUri: this.#open.get(uri)!.components,
          editorPosition: 0,
          id: getEditorId(uri),
          options: {
            cursorStyle: 1,
            indentSize: 2,
            insertSpaces: true,
            lineNumbers: 1,
            originalIndentSize: 2,
            tabSize: 2,
          },
          selections: [
            { positionColumn: 1, positionLineNumber: 1, selectionStartColumn: 1, selectionStartLineNumber: 1 },
          ],
          visibleRanges: [start],
        },
      ],
      newActiveEditor: getEditorId(uri),
    })
  }
}
