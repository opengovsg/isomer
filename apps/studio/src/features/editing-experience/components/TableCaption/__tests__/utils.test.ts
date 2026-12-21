import {
  LEGACY_REQUIRED_TABLE_CAPTION,
  isEmptyTableCaption,
  isPlaceholderTableCaption,
  LEGACY_DEFAULT_TABLE_CAPTION,
  normalizeTableCaption,
  normalizeTableCaptionsInContent,
} from "../utils"

describe("isEmptyTableCaption", () => {
  it("treats only blank captions as empty", () => {
    // Arrange / Act / Assert
    expect(isEmptyTableCaption("")).toBe(true)
    expect(isEmptyTableCaption("   ")).toBe(true)
    expect(isEmptyTableCaption(LEGACY_REQUIRED_TABLE_CAPTION)).toBe(false)
    expect(isEmptyTableCaption(LEGACY_DEFAULT_TABLE_CAPTION)).toBe(false)
  })
})

describe("isPlaceholderTableCaption", () => {
  it("treats empty and default captions as placeholders", () => {
    // Arrange / Act / Assert
    expect(isPlaceholderTableCaption("")).toBe(true)
    expect(isPlaceholderTableCaption("   ")).toBe(true)
    expect(isPlaceholderTableCaption(LEGACY_REQUIRED_TABLE_CAPTION)).toBe(true)
    expect(isPlaceholderTableCaption(LEGACY_DEFAULT_TABLE_CAPTION)).toBe(true)
  })

  it("treats real captions as non-placeholder", () => {
    // Arrange / Act / Assert
    expect(isPlaceholderTableCaption("Quarterly revenue")).toBe(false)
  })
})

describe("normalizeTableCaption", () => {
  it("collapses line breaks and surrounding spaces to a single space", () => {
    // Arrange / Act / Assert
    expect(normalizeTableCaption("Fees\nfor 2026")).toBe("Fees for 2026")
    expect(normalizeTableCaption("Fees \n 2026")).toBe("Fees 2026")
    expect(normalizeTableCaption("Fees  2026")).toBe("Fees  2026")
    expect(normalizeTableCaption("Fees\r\n2026")).toBe("Fees 2026")
  })
})

describe("normalizeTableCaptionsInContent", () => {
  it("flattens captions on nested tables and leaves other text alone", () => {
    // Arrange
    const content = {
      type: "accordion",
      details: {
        type: "prose",
        content: [
          {
            type: "table",
            attrs: { caption: "Fees\nfor 2026" },
          },
          {
            type: "paragraph",
            content: [{ type: "text", text: "Keep\nthis" }],
          },
        ],
      },
    }

    // Act
    const normalized = normalizeTableCaptionsInContent(content)

    // Assert
    expect(normalized.details.content[0]).toMatchObject({
      attrs: { caption: "Fees for 2026" },
    })
    expect(normalized.details.content[1]).toMatchObject({
      content: [{ text: "Keep\nthis" }],
    })
  })
})
