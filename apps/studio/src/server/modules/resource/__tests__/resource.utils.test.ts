import { describe, expect, it } from "vitest"

import { tokenizeSearchQuery } from "../resource.utils"

describe("tokenizeSearchQuery", () => {
  it("returns empty array for empty string", () => {
    // Arrange / Act / Assert
    expect(tokenizeSearchQuery("")).toEqual([])
  })

  it("returns empty array for whitespace-only string", () => {
    // Arrange / Act / Assert
    expect(tokenizeSearchQuery("   ")).toEqual([])
  })

  it("handles multiple consecutive spaces between terms", () => {
    // Arrange / Act / Assert
    expect(tokenizeSearchQuery("foo   bar")).toEqual(["foo", "bar"])
  })

  it("lowercases all terms", () => {
    // Arrange / Act / Assert
    expect(tokenizeSearchQuery("Foo BAR")).toEqual(["foo", "bar"])
  })

  it("deduplicates repeated terms", () => {
    // Arrange / Act / Assert
    expect(tokenizeSearchQuery("foo foo bar")).toEqual(["foo", "bar"])
  })

  it("trims leading and trailing whitespace", () => {
    // Arrange / Act / Assert
    expect(tokenizeSearchQuery("  foo bar  ")).toEqual(["foo", "bar"])
  })
})
