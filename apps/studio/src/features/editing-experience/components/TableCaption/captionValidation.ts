import type { Node as ProseMirrorNode } from "@tiptap/pm/model"
import type { Editor } from "@tiptap/react"
import { Plugin, PluginKey } from "@tiptap/pm/state"

import { isPlaceholderTableCaption } from "./utils"

const captionErrorsRevealedKey = new PluginKey<boolean>(
  "tableCaptionErrorsRevealed",
)

/** Remembers that Save flagged empty captions, so their errors stay live until the editor closes. */
export const tableCaptionErrorsPlugin = () =>
  new Plugin<boolean>({
    key: captionErrorsRevealedKey,
    state: {
      init: () => false,
      apply: (tr, revealed) =>
        (tr.getMeta(captionErrorsRevealedKey) as boolean | undefined) ??
        revealed,
    },
  })

export const areTableCaptionErrorsRevealed = (editor: Editor): boolean =>
  captionErrorsRevealedKey.getState(editor.state) ?? false

export const subscribeTableCaptionErrors = (
  editor: Editor,
  listener: () => void,
) => {
  editor.on("transaction", listener)
  return () => {
    editor.off("transaction", listener)
  }
}

export const hasEmptyTableCaption = (table: ProseMirrorNode): boolean =>
  isPlaceholderTableCaption(String(table.attrs.caption ?? ""))

/** Some header text plus a non-header row with text. */
export const isFilledTable = (table: ProseMirrorNode): boolean => {
  let hasHeaderText = false
  let hasBodyText = false
  table.forEach((row) => {
    const isHeaderRow = row.children.every(
      (cell) => cell.type.name === "tableHeader",
    )
    row.forEach((cell) => {
      if (!cell.textContent.trim()) return
      if (cell.type.name === "tableHeader") hasHeaderText = true
      if (!isHeaderRow) hasBodyText = true
    })
  })
  return hasHeaderText && hasBodyText
}

// ponytail: module-wide set, assumes only the open drawer's editors are mounted.
const tableEditors = new Set<Editor>()

export const registerTableEditor = (editor: Editor) => {
  tableEditors.add(editor)
}

export const unregisterTableEditor = (editor: Editor) => {
  tableEditors.delete(editor)
}

/**
 * Flags every empty table caption in the mounted editors and focuses the
 * first one. Returns true when the save should be blocked.
 */
export const revealEmptyTableCaptions = (): boolean => {
  let hasEmptyCaption = false
  let firstTextarea: HTMLTextAreaElement | null = null

  for (const editor of tableEditors) {
    // Unmounted editors are destroyed a tick later; skip them meanwhile.
    if (editor.isDestroyed || !editor.view.dom.isConnected) continue
    let firstPos: number | null = null
    editor.state.doc.descendants((node, pos) => {
      if (firstPos !== null) return false
      if (node.type.name !== "table") return true
      if (hasEmptyTableCaption(node)) firstPos = pos
      return false
    })
    if (firstPos === null) continue

    hasEmptyCaption = true
    editor.view.dispatch(
      editor.state.tr
        .setMeta(captionErrorsRevealedKey, true)
        .setMeta("addToHistory", false),
    )
    const tableDom = editor.view.nodeDOM(firstPos)
    if (!firstTextarea && tableDom instanceof HTMLElement) {
      firstTextarea = tableDom.querySelector("textarea")
    }
  }

  firstTextarea?.focus()
  return hasEmptyCaption
}
