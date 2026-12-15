import type { ResolvedPos } from "@tiptap/pm/model"
import type { CommandProps, KeyboardShortcutCommand } from "@tiptap/react"
import { Selection } from "@tiptap/pm/state"
import { isiOS, isMacOS } from "@tiptap/react"

const inListItem = ($pos: ResolvedPos) =>
  $pos.depth >= 2 && $pos.node(-1).type.name === "listItem"

// shortcut: temporary until ISOM-2713's unnumbered paragraphs ship; that PR
// deletes this file. It keeps today's Backspace so this release never writes
// list items with more than one paragraph (older editors can't load them).
export const keepListItemsSingleParagraph = ({
  tr,
  commands,
}: CommandProps): boolean => {
  const { $from, empty } = tr.selection
  if (!empty || $from.parentOffset > 0 || !inListItem($from)) return false
  if ($from.index(-1) > 0) return false
  // A later item nests under the item above, as Backspace did before.
  if ($from.index(-2) > 0) return commands.sinkListItem("listItem")
  // The first sub-item joins its text onto the parent item's line, when that
  // line is directly above. After another sub-list, stock Backspace joins the
  // two lists instead.
  const listIndex = $from.depth >= 4 ? $from.index(-3) : 0
  if (
    listIndex > 0 &&
    $from.node(-3).type.name === "listItem" &&
    $from.node(-3).child(listIndex - 1).type.name === "paragraph"
  ) {
    return commands.joinTextblockBackward()
  }
  return false
}

// Stock Delete at the end of an item would join the next item in as a second
// paragraph; join its text onto this line instead, as Word does. A paragraph
// after the list keeps stock Delete.
export const keepListItemsSingleParagraphForward = ({
  tr,
  commands,
}: CommandProps): boolean => {
  const { $from, empty } = tr.selection
  if (!empty || $from.parentOffset < $from.parent.content.size) return false
  if (!inListItem($from)) return false
  const next = Selection.findFrom(tr.doc.resolve($from.after()), 1, true)
  if (!next || !inListItem(next.$from)) return false
  return commands.joinTextblockForward()
}

/** Binds the guards to every key Tiptap's core keymap uses for joining. */
export const keepListItemsSingleParagraphShortcuts = (
  run: (command: (props: CommandProps) => boolean) => boolean,
): Record<string, KeyboardShortcutCommand> => {
  const backward = () => run(keepListItemsSingleParagraph)
  const forward = () => run(keepListItemsSingleParagraphForward)
  const shortcuts: Record<string, KeyboardShortcutCommand> = {
    Backspace: backward,
    "Mod-Backspace": backward,
    "Shift-Backspace": backward,
    Delete: forward,
    "Mod-Delete": forward,
  }
  if (isiOS() || isMacOS()) {
    Object.assign(shortcuts, {
      "Ctrl-h": backward,
      "Alt-Backspace": backward,
      "Ctrl-d": forward,
      "Ctrl-Alt-Backspace": forward,
      "Alt-Delete": forward,
      "Alt-d": forward,
    })
  }
  return shortcuts
}
