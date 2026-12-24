import type { IsomerSchema } from "@opengovsg/isomer-components"

// A re-added children pages block is the existing hidden block, so discarding
// hides it again, the same as deleting it does. Other added blocks are new and
// are removed.
export const discardAddedBlock = (
  pageState: IsomerSchema,
  addedBlockIndex: number | null,
): IsomerSchema => {
  if (addedBlockIndex === null) {
    return pageState
  }

  const addedBlock = pageState.content[addedBlockIndex]
  if (addedBlock?.type === "childrenpages") {
    return {
      ...pageState,
      content: pageState.content.map((block, index) =>
        index === addedBlockIndex ? { ...addedBlock, isHidden: true } : block,
      ),
    }
  }

  return {
    ...pageState,
    content: pageState.content.filter((_, index) => index !== addedBlockIndex),
  }
}
