import { describe, expect, it } from "vitest"

import { normalizeProseContentForEditor } from "../normalizeProseContentForEditor"

describe("normalizeProseContentForEditor", () => {
  it("should insert an empty paragraph when prose content is empty", () => {
    // Arrange / Act
    const content = { type: "prose", content: [] }

    // Assert
    expect(normalizeProseContentForEditor(content)).toEqual({
      type: "prose",
      content: [
        {
          type: "paragraph",
        },
      ],
    })
  })

  it("should leave valid prose content unchanged", () => {
    // Arrange / Act
    const content = {
      type: "prose",
      content: [
        {
          type: "paragraph",
          content: [{ type: "text", text: "Hello world" }],
        },
      ],
    }

    // Assert
    expect(normalizeProseContentForEditor(content)).toBe(content)
  })

  it("should leave non-prose data unchanged", () => {
    // Arrange / Act
    const content = { type: "callout", content: {} }

    // Assert
    expect(normalizeProseContentForEditor(content)).toBe(content)
  })

  it("should strip stored empty text nodes, including inside table cells", () => {
    // Arrange / Act
    const content = {
      type: "prose",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "" }] },
        { type: "paragraph", content: [{ type: "text", text: "keep" }] },
        {
          type: "table",
          content: [
            {
              type: "tableRow",
              content: [
                {
                  type: "tableCell",
                  content: [
                    {
                      type: "paragraph",
                      content: [{ type: "text", text: "" }],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    }

    // Assert
    expect(normalizeProseContentForEditor(content)).toEqual({
      type: "prose",
      content: [
        { type: "paragraph" },
        { type: "paragraph", content: [{ type: "text", text: "keep" }] },
        {
          type: "table",
          content: [
            {
              type: "tableRow",
              content: [
                { type: "tableCell", content: [{ type: "paragraph" }] },
              ],
            },
          ],
        },
      ],
    })
  })
})
