import { describe, expect, it } from "vitest"

import { getPlainTextFromAst } from "../getPlainTextFromAst"

describe("getPlainTextFromAst", () => {
  it("joins text nodes without an HTML round-trip", () => {
    // Arrange / Act
    const text = getPlainTextFromAst([
      { type: "text", text: "A & B < C" },
      { type: "text", text: " &amp;" },
    ])

    // Assert
    expect(text).toBe("A & B < C &amp;")
  })

  it("drops hard breaks by default so headings do not show tags", () => {
    // Arrange / Act
    const text = getPlainTextFromAst([
      { type: "text", text: "First" },
      { type: "hardBreak" },
      { type: "text", text: "Second" },
    ])

    // Assert
    expect(text).toBe("FirstSecond")
  })

  it("replaces hard breaks with the given separator", () => {
    // Arrange / Act
    const text = getPlainTextFromAst(
      [
        { type: "text", text: "First" },
        { type: "hardBreak" },
        { type: "text", text: "Second" },
      ],
      " ",
    )

    // Assert
    expect(text).toBe("First Second")
  })

  it("returns an empty string for missing or empty content", () => {
    // Arrange / Act / Assert
    expect(getPlainTextFromAst(undefined)).toBe("")
    expect(getPlainTextFromAst([])).toBe("")
  })
})
