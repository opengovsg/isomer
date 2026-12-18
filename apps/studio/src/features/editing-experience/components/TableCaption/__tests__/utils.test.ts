import {
  LEGACY_REQUIRED_TABLE_CAPTION,
  isEmptyTableCaption,
  isPlaceholderTableCaption,
  LEGACY_DEFAULT_TABLE_CAPTION,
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
    expect(isPlaceholderTableCaption("")).toBe(true)
    expect(isPlaceholderTableCaption("   ")).toBe(true)
    expect(isPlaceholderTableCaption(LEGACY_REQUIRED_TABLE_CAPTION)).toBe(true)
    expect(isPlaceholderTableCaption(LEGACY_DEFAULT_TABLE_CAPTION)).toBe(true)
  })

  it("treats real captions as non-placeholder", () => {
    expect(isPlaceholderTableCaption("Quarterly revenue")).toBe(false)
  })
})
