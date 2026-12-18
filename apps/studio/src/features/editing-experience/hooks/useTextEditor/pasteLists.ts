import type { NodeType } from "@tiptap/pm/model"
import { Extension } from "@tiptap/react"

import { markerListPlugin } from "./pasteMarkerLists"
import { wordListPlugin } from "./pasteWordLists"

export interface ListTypes {
  paragraph: NodeType
  bullet: NodeType
  ordered: NodeType
  item: NodeType
}

// Turns pasted list-like content into real lists. Paste handlers run in
// plugin order and the first to handle a paste wins, so this sits above Link
// (priority 1000), whose handlePaste also acts on pastes.
export const PasteLists = Extension.create({
  name: "pasteLists",
  priority: 1001,
  addProseMirrorPlugins() {
    const { paragraph, unorderedList, orderedList, listItem } =
      this.editor.schema.nodes
    if (!paragraph || !unorderedList || !orderedList || !listItem) return []
    const types: ListTypes = {
      paragraph,
      bullet: unorderedList,
      ordered: orderedList,
      item: listItem,
    }
    // Word's HTML is rebuilt into real lists before marker lines are read.
    return [wordListPlugin(), markerListPlugin(types)]
  },
})
