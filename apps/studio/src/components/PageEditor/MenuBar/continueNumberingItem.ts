import type { Editor } from "@tiptap/react"
import { BiListPlus } from "react-icons/bi"
import { toggleContinueNumbering } from "~/features/editing-experience/hooks/useTextEditor/continueNumbering"

import type { MenubarNestedItem } from "./MenubarItem/types"

/** "Continue numbering" toggle for the Lists group; does nothing outside a numbered list. */
export const getContinueNumberingItem = (
  editor: Editor,
): MenubarNestedItem => ({
  type: "item",
  icon: BiListPlus,
  title: "Continue numbering from previous list",
  action: () => editor.chain().focus().command(toggleContinueNumbering).run(),
  isActive: () => editor.isActive("orderedList", { continuePrevious: true }),
})
