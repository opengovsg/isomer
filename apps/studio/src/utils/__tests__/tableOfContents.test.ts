import type { IsomerComponent } from "@opengovsg/isomer-components"
import { describe, expect, it } from "vitest"

import { getHasTableOfContents } from "../tableOfContents"

const prose = (...headings: string[]): IsomerComponent => ({
  type: "prose",
  content: headings.map((text) => ({
    type: "heading",
    attrs: { level: 2, id: text },
    content: [{ type: "text", text }],
  })),
})

describe("getHasTableOfContents", () => {
  it("is true for a Content page with 2 section headings", () => {
    // Arrange
    const content = [prose("Who can apply", "How to apply")]

    // Act
    const result = getHasTableOfContents("content", content)

    // Assert
    expect(result).toBe(true)
  })

  it("counts block titles as entries, as the layout does", () => {
    // Arrange
    const content: IsomerComponent[] = [
      prose("Who can apply"),
      {
        type: "infocards",
        title: "Our services",
        cards: [],
        variant: "cardsWithoutImages",
      } as unknown as IsomerComponent,
    ]

    // Act
    const result = getHasTableOfContents("index", content)

    // Assert
    expect(result).toBe(true)
  })

  it("is false with only 1 entry", () => {
    // Arrange
    const content = [prose("Only one heading")]

    // Act
    const result = getHasTableOfContents("database", content)

    // Assert
    expect(result).toBe(false)
  })

  it("is false for layouts without a table of contents", () => {
    // Arrange
    const content = [prose("First heading", "Second heading")]

    // Act
    const result = getHasTableOfContents("article", content)

    // Assert
    expect(result).toBe(false)
  })

  it("ignores empty headings", () => {
    // Arrange
    const content = [prose("Real heading", "   ")]

    // Act
    const result = getHasTableOfContents("content", content)

    // Assert
    expect(result).toBe(false)
  })
})
