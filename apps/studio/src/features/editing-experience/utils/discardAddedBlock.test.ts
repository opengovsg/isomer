import type {
  IsomerComponent,
  IsomerSchema,
} from "@opengovsg/isomer-components"
import { describe, expect, it } from "vitest"

import { discardAddedBlock } from "./discardAddedBlock"

const PROSE_BLOCK: IsomerComponent = { type: "prose", content: [] }
const CHILDREN_PAGES_BLOCK: IsomerComponent = {
  type: "childrenpages",
  variant: "rows",
  showSummary: true,
  showThumbnail: false,
  isHidden: false,
}

const pageWith = (content: IsomerSchema["content"]): IsomerSchema => ({
  version: "0.1.0",
  layout: "content",
  page: { title: "About us", description: "About us" },
  content,
})

describe("discardAddedBlock", () => {
  it("returns the page unchanged when no block was added", () => {
    // Arrange
    const page = pageWith([PROSE_BLOCK])

    // Act
    const result = discardAddedBlock(page, null)

    // Assert
    expect(result).toBe(page)
  })

  it("removes a newly added block", () => {
    // Arrange
    const page = pageWith([PROSE_BLOCK, PROSE_BLOCK])

    // Act
    const result = discardAddedBlock(page, 1)

    // Assert
    expect(result.content).toEqual([PROSE_BLOCK])
  })

  it("hides a re-added children pages block instead of removing it", () => {
    // Arrange
    const page = pageWith([PROSE_BLOCK, CHILDREN_PAGES_BLOCK])

    // Act
    const result = discardAddedBlock(page, 1)

    // Assert
    expect(result.content).toEqual([
      PROSE_BLOCK,
      { ...CHILDREN_PAGES_BLOCK, isHidden: true },
    ])
  })
})
