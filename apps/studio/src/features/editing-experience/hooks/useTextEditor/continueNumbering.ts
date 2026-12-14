import type { Node as PMNode } from "@tiptap/pm/model"
import type { Transaction } from "@tiptap/pm/state"
import type { CommandProps } from "@tiptap/react"
import { Plugin, PluginKey } from "@tiptap/pm/state"

const ORDERED_LIST = "orderedList"

const startOf = (list: PMNode) => Number(list.attrs.start ?? 1)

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
    if (start !== startOf(child)) {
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
export const toggleContinueNumbering = ({
  tr,
  dispatch,
}: CommandProps): boolean => {
  const { $from } = tr.selection
  for (let depth = $from.depth; depth > 0; depth--) {
    const node = $from.node(depth)
    if (node.type.name !== ORDERED_LIST) continue
    if (dispatch) {
      const continuePrevious = !node.attrs.continuePrevious
      tr.setNodeMarkup($from.before(depth), undefined, {
        ...node.attrs,
        continuePrevious,
        ...(!continuePrevious && { start: 1 }),
      })
    }
    return true
  }
  return false
}
