import { describe, expect, it } from "vitest"

import { getHighlightedSegments } from "../getHighlightedSegments"

describe("getHighlightedSegments", () => {
  it("highlights terms at the start of title words, case-insensitively", () => {
    // Arrange / Act
    const result = getHighlightedSegments("Covid Testing", ["test"], " ")

    // Assert
    expect(result).toEqual([
      { text: "Covid ", isHighlighted: false },
      { text: "Test", isHighlighted: true },
      { text: "ing", isHighlighted: false },
    ])
  })

  it("highlights terms at the start of slug segments", () => {
    // Arrange / Act
    const result = getHighlightedSegments("dc24-01", ["01"], "-")

    // Assert
    expect(result).toEqual([
      { text: "dc24-", isHighlighted: false },
      { text: "01", isHighlighted: true },
    ])
  })

  it("highlights terms after a character that lengthens when lowercased", () => {
    // Arrange / Act
    // "İ".toLowerCase() is two code units, which shifts offsets in the lowercased copy
    const result = getHighlightedSegments(
      "İstanbul Circular",
      ["circular"],
      " ",
    )

    // Assert
    expect(result).toEqual([
      { text: "İstanbul ", isHighlighted: false },
      { text: "Circular", isHighlighted: true },
    ])
  })

  it("does not highlight terms in the middle of a segment", () => {
    // Arrange / Act
    const result = getHighlightedSegments("dc2401", ["01"], "-")

    // Assert
    expect(result).toEqual([{ text: "dc2401", isHighlighted: false }])
  })

  it("highlights a term that spans segments, as from a pasted URL", () => {
    // Arrange / Act
    const result = getHighlightedSegments("dc24-01-annex", ["dc24-01"], "-")

    // Assert
    expect(result).toEqual([
      { text: "dc24-01", isHighlighted: true },
      { text: "-annex", isHighlighted: false },
    ])
  })

  it("merges overlapping matches from different terms", () => {
    // Arrange / Act
    const result = getHighlightedSegments("planning", ["plan", "planning"], " ")

    // Assert
    expect(result).toEqual([{ text: "planning", isHighlighted: true }])
  })

  it("returns no segments for empty text", () => {
    // Arrange / Act
    const result = getHighlightedSegments("", ["plan"], " ")

    // Assert
    expect(result).toEqual([])
  })
})
