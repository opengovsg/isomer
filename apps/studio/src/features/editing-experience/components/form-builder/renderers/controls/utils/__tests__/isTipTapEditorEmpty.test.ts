import { isTiptapEditorEmpty } from "../isTipTapEditorEmpty"

describe("isTiptapEditorEmpty", () => {
  it("should return true if the editor is empty", () => {
    // Arrange / Act / Assert
    expect(isTiptapEditorEmpty({ type: "prose", content: [] })).toBe(true)
  })

  it("should return true if the editor has empty paragraph", () => {
    // Arrange / Act / Assert
    expect(
      isTiptapEditorEmpty({
        type: "prose",
        content: [{ type: "paragraph" }],
      }),
    ).toBe(true)
  })

  it("should return true if the editor has empty heading", () => {
    // Arrange / Act / Assert
    expect(
      isTiptapEditorEmpty({
        type: "prose",
        content: [{ type: "heading", attrs: { level: 2 } }],
      }),
    ).toBe(true)
  })

  it("should return true if the editor is undefined", () => {
    // Arrange / Act / Assert
    expect(isTiptapEditorEmpty(undefined)).toBe(true)
  })

  it("should return false if the editor has paragraph with empty text", () => {
    // Arrange / Act / Assert
    expect(
      isTiptapEditorEmpty({
        type: "prose",
        content: [{ type: "paragraph", content: [{ type: "text", text: "" }] }],
      }),
    ).toBe(false)
  })

  it("should return false if the editor has multiple content blocks", () => {
    // Arrange / Act / Assert
    expect(
      isTiptapEditorEmpty({
        type: "prose",
        content: [
          { type: "paragraph", content: [{ type: "text", text: "test" }] },
          { type: "paragraph", content: [{ type: "text", text: "test2" }] },
        ],
      }),
    ).toBe(false)
  })

  it("should return false if the editor has non-text content", () => {
    // Arrange / Act / Assert
    expect(
      isTiptapEditorEmpty({
        type: "prose",
        content: [{ type: "divider" }],
      }),
    ).toBe(false)
  })

  it("should return false if the editor has non-empty paragraph", () => {
    // Arrange / Act / Assert
    expect(
      isTiptapEditorEmpty({
        type: "prose",
        content: [
          {
            type: "paragraph",
            content: [{ type: "text", text: "test" }],
          },
        ],
      }),
    ).toBe(false)
  })

  it("should return false if the editor has non-empty heading", () => {
    // Arrange / Act / Assert
    expect(
      isTiptapEditorEmpty({
        type: "prose",
        content: [
          {
            type: "heading",
            attrs: { level: 2 },
            content: [{ type: "text", text: "test" }],
          },
        ],
      }),
    ).toBe(false)
  })

  it("should return false if editor type is not prose", () => {
    // Arrange / Act / Assert
    expect(
      isTiptapEditorEmpty({
        type: "paragraph",
        content: [],
      }),
    ).toBe(false)
  })
})
