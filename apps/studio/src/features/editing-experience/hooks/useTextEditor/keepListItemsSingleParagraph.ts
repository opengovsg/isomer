import type { CommandProps } from "@tiptap/react"

// shortcut: temporary until ISOM-2713's unnumbered paragraphs ship; that PR
// deletes this file. It keeps today's Backspace so this release never writes
// list items with more than one paragraph (older editors can't load them).
export const keepListItemsSingleParagraph = ({
  tr,
  commands,
}: CommandProps): boolean => {
  const { $from, empty } = tr.selection
  if (!empty || $from.parentOffset > 0 || $from.depth < 3) return false
  if ($from.node(-1).type.name !== "listItem" || $from.index(-1) > 0) {
    return false
  }
  // A later item nests under the item above, as Backspace did before.
  if ($from.index(-2) > 0) return commands.sinkListItem("listItem")
  // The first sub-item joins its text onto the parent item's line.
  if ($from.depth >= 4 && $from.node(-3).type.name === "listItem") {
    return commands.joinTextblockBackward()
  }
  return false
}

// Stock Delete at the end of an item would join the next item in as a second
// paragraph; join its text onto this line instead, as Word does.
export const keepListItemsSingleParagraphForward = ({
  tr,
  commands,
}: CommandProps): boolean => {
  const { $from, empty } = tr.selection
  if (!empty || $from.parentOffset < $from.parent.content.size) return false
  if ($from.depth < 3 || $from.node(-1).type.name !== "listItem") return false
  return commands.joinTextblockForward()
}
