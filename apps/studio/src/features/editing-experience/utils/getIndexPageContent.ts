import type { IsomerComponent } from "@opengovsg/isomer-components"
import { DEFAULT_BLOCKS } from "~/components/PageEditor/constants"

// A page keeps at most one child pages block, and removing it only hides it:
// show the one it has rather than adding a second.
export const getIndexPageContent = (
  content: IsomerComponent[],
): IsomerComponent[] => {
  if (!content.some((block) => block.type === "childrenpages")) {
    return [...content, DEFAULT_BLOCKS.childrenpages]
  }

  return content.map((block) =>
    block.type === "childrenpages" ? { ...block, isHidden: false } : block,
  )
}
