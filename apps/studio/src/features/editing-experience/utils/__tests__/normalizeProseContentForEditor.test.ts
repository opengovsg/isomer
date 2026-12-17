import { describe, expect, it } from "vitest"

import { normalizeProseContentForEditor } from "../normalizeProseContentForEditor"

describe("normalizeProseContentForEditor", () => {
  it("should insert an empty paragraph when prose content is empty", () => {
    // Arrange / Act / Assert
    const content = { type: "prose", content: [] }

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
    // Arrange / Act / Assert
    const content = {
      type: "prose",
      content: [
        {
          type: "paragraph",
          content: [{ type: "text", text: "Hello world" }],
        },
      ],
    }

    expect(normalizeProseContentForEditor(content)).toBe(content)
  })

  it("should leave non-prose data unchanged", () => {
    // Arrange / Act / Assert
    const content = { type: "callout", content: {} }

    expect(normalizeProseContentForEditor(content)).toBe(content)
  })

  it("should strip stored empty text nodes, including inside table cells", () => {
    // Arrange / Act / Assert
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
