import type { IsomerComponent } from "@opengovsg/isomer-components"

// A page keeps at most one child pages block: removing it hides it, and adding
// it again shows the hidden one, so its ordering survives.
export const getChildrenPagesBlocks = (content: IsomerComponent[]) =>
  content.filter(
    (block): block is Extract<IsomerComponent, { type: "childrenpages" }> =>
      block.type === "childrenpages",
  )
