import type { ResolvedPos } from "@tiptap/pm/model"
import type { CommandProps } from "@tiptap/react"

const LIST_ITEM = "listItem"
const PARAGRAPH = "paragraph"

// True when the caret's paragraph is a 2nd+ (unnumbered) paragraph of a list item.
const isInUnnumberedParagraph = ($pos: ResolvedPos) =>
  $pos.parent.type.name === PARAGRAPH &&
  $pos.depth > 1 &&
  $pos.node(-1).type.name === LIST_ITEM &&
  $pos.index(-1) > 0

/**
 * Turns the unnumbered paragraph at the caret into its own list item, taking
 * the rest of the item with it. With `listType`, only inside that list type.
 */
export const splitItemAtUnnumberedParagraph =
  (listType?: string) =>
  ({ tr, dispatch }: CommandProps): boolean => {
    const { $from, $to } = tr.selection
    if (!isInUnnumberedParagraph($from)) return false
    // A selection beyond this item goes to the normal list toggle.
    const sameItem =
      $to.depth === $from.depth && $to.start(-1) === $from.start(-1)
    if (!sameItem) return false
    if (listType && $from.node(-2).type.name !== listType) return false
    if (dispatch) {
      // Each selected paragraph becomes its own item, as in Word. Split from
      // the last so earlier positions stay valid.
      const item = $from.node(-1)
      for (let i = $to.index(-1); i >= $from.index(-1); i--) {
        let pos = $from.start(-1)
        for (let j = 0; j < i; j++) pos += item.child(j).nodeSize
        if (item.child(i).type.name === PARAGRAPH) tr.split(pos, 1)
      }
    }
    return true
  }

/** Enter in an unnumbered paragraph: another one, or a new item when empty. */
export const enterInUnnumberedParagraph = (props: CommandProps): boolean => {
  const { $from, $to, empty } = props.tr.selection
  if (!isInUnnumberedParagraph($from)) return false
  if (!empty) {
    // As in Word, replace the selected text, then Enter as at a caret.
    if (!$from.sameParent($to)) return false
    props.tr.deleteSelection()
  }
  if (props.tr.selection.$from.parent.content.size === 0) {
    return splitItemAtUnnumberedParagraph()(props)
  }
  return props.commands.splitBlock()
}

/**
 * Backspace at the start of an unnumbered paragraph joins its text onto the
 * line above, even when that line is in a sub-list, so the list never splits.
 */
export const joinUnnumberedParagraphBackward = (
  props: CommandProps,
): boolean => {
  const { $from, empty } = props.tr.selection
  if (!empty || $from.parentOffset > 0 || !isInUnnumberedParagraph($from)) {
    return false
  }
  return props.commands.joinTextblockBackward()
}
