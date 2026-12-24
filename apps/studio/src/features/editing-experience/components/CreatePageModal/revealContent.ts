import type { IsomerComponent } from "@opengovsg/isomer-components"

const countParts = (block: IsomerComponent) =>
  block.type === "prose" ? Math.max(1, block.content?.length ?? 0) : 1

/** Text appears a paragraph at a time, and every other block appears whole. */
export const countRevealParts = (content: IsomerComponent[]) =>
  content.reduce((total, block) => total + countParts(block), 0)

export const getRevealedContent = (
  content: IsomerComponent[],
  partCount: number,
): IsomerComponent[] => {
  let remaining = partCount
  return content.flatMap((block) => {
    if (remaining <= 0) return []
    const shown = remaining
    remaining -= countParts(block)
    return block.type === "prose" && block.content
      ? [{ ...block, content: block.content.slice(0, shown) }]
      : [block]
  })
}
