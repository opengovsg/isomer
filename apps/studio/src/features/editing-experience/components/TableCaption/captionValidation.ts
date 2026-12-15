import type { Node as ProseMirrorNode } from "@tiptap/pm/model"
import type { Editor } from "@tiptap/react"
import { Plugin, PluginKey } from "@tiptap/pm/state"

import { isEmptyTableCaption } from "./utils"

const captionErrorsRevealedKey = new PluginKey<boolean>(
  "tableCaptionErrorsRevealed",
)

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
  isEmptyTableCaption(String(table.attrs.caption ?? ""))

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

const tableEditors = new Set<Editor>()

export const registerTableEditor = (editor: Editor) => {
  tableEditors.add(editor)
}

export const unregisterTableEditor = (editor: Editor) => {
  tableEditors.delete(editor)
}

const isMounted = (editor: Editor) =>
  !editor.isDestroyed && editor.view.dom.isConnected

export const revealEmptyTableCaptions = (): boolean => {
  let hasEmptyCaption = false
  let firstTextarea: HTMLTextAreaElement | null = null

  for (const editor of tableEditors) {
    if (!isMounted(editor)) continue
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
