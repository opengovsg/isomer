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
      if (isEmptyTableCaption(String(node.attrs.caption ?? ""))) firstPos = pos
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
