import type { Node as PMNode } from "@tiptap/pm/model"
import type { Transaction } from "@tiptap/pm/state"
import type { Editor } from "@tiptap/react"
import { Plugin, PluginKey } from "@tiptap/pm/state"

const ORDERED_LIST = "orderedList"

// A pasted start="" parses as NaN; treat anything non-numeric as 1.
const startOf = (list: PMNode) => {
  const start = Number(list.attrs.start ?? 1)
  return Number.isFinite(start) ? start : 1
}

// Within one parent, a continued list starts after the nearest earlier
// numbered list. Attr-only changes keep positions valid within the same tr.
const renumberChildren = (
  parent: PMNode,
  contentStart: number,
  tr: Transaction,
) => {
  let next: number | null = null
  parent.forEach((child, offset) => {
    if (child.type.name !== ORDERED_LIST) return
    const start = child.attrs.continuePrevious ? (next ?? 1) : startOf(child)
    // Compare with the stored value so a NaN start gets written back as a number.
    if (start !== child.attrs.start) {
      tr.setNodeMarkup(contentStart + offset, undefined, {
        ...child.attrs,
        start,
      })
    }
    next = start + child.childCount
  })
}

/** Keeps `start` of every "continue from previous list" list up to date. */
export const createContinueNumberingPlugin = () =>
  new Plugin({
    key: new PluginKey("continueNumbering"),
    appendTransaction: (transactions, _oldState, newState) => {
      if (!transactions.some((tr) => tr.docChanged)) return null
      const { tr, doc } = newState
      renumberChildren(doc, 0, tr)
      doc.descendants((node, pos) => {
        if (!node.isTextblock) renumberChildren(node, pos + 1, tr)
        return !node.isTextblock
      })
      return tr.docChanged ? tr : null
    },
  })

/** Turns "continue from previous list" on or off for the numbered list at the caret; off returns it to 1. */
export const toggleContinueNumbering = (editor: Editor): boolean => {
  // With a range, updateAttributes would change every list in it, so collapse
  // to the start first, then read that list.
  editor.commands.setTextSelection(editor.state.selection.from)
  const isOn = editor.getAttributes(ORDERED_LIST).continuePrevious === true
  return editor
    .chain()
    .focus()
    .updateAttributes(
      ORDERED_LIST,
      isOn ? { continuePrevious: null, start: 1 } : { continuePrevious: true },
    )
    .run()
}
