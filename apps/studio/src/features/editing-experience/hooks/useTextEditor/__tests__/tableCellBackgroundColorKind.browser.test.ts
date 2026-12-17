import type { JSONContent } from "@tiptap/react"
import { TableRow } from "@tiptap/extension-table-row"
import { Editor } from "@tiptap/react"
import { afterEach, describe, expect, it } from "vitest"

import {
  BASE_EXTENSIONS,
  IsomerTable,
  IsomerTableCell,
  IsomerTableHeader,
  PROSE_EXTENSIONS,
} from "../constants"

const tableDoc = ({
  headerColor,
  bodyColor,
}: {
  headerColor: string | null
  bodyColor: string | null
}): JSONContent => ({
  type: "prose",
  content: [
    {
      type: "table",
      content: [
        {
          type: "tableRow",
          content: [
            {
              type: "tableHeader",
              attrs: { backgroundColor: headerColor },
              content: [
                {
                  type: "paragraph",
                  content: [{ type: "text", text: "H" }],
                },
              ],
            },
          ],
        },
        {
          type: "tableRow",
          content: [
            {
              type: "tableCell",
              attrs: { backgroundColor: bodyColor },
              content: [
                {
                  type: "paragraph",
                  content: [{ type: "text", text: "B" }],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
})

const createEditor = (content: JSONContent) => {
  const element = document.createElement("div")
  document.body.append(element)

  return new Editor({
    element,
    extensions: [
      ...BASE_EXTENSIONS,
      ...PROSE_EXTENSIONS,
      IsomerTable,
      TableRow,
      IsomerTableHeader,
      IsomerTableCell,
    ],
    content,
  })
}

describe("TipTap table cell backgroundColor", () => {
  let editor: Editor | undefined

  afterEach(() => {
    editor?.destroy()
    editor = undefined
    document.body.replaceChildren()
  })

  it("clears backgroundColor when a cell changes between header and body", () => {
    // Arrange
    editor = createEditor(
      tableDoc({
        headerColor: "blue",
        bodyColor: "pink",
      }),
    )

    // Act
    editor.chain().focus().toggleHeaderRow().run()

    // Assert
    expect(editor.getJSON()).toMatchObject({
      content: [
        {
          type: "table",
          content: [
            {
              type: "tableRow",
              content: [
                { type: "tableCell", attrs: { backgroundColor: null } },
              ],
            },
            {
              type: "tableRow",
              content: [
                { type: "tableCell", attrs: { backgroundColor: "pink" } },
              ],
            },
          ],
        },
      ],
    })
  })

  it("emits palette data attributes on header and body cells", () => {
    // Arrange
    editor = createEditor(
      tableDoc({
        headerColor: "blue",
        bodyColor: "pink",
      }),
    )

    // Act
    const html = editor.getHTML()

    // Assert
    expect(html).toMatch(/<th\b[^>]*data-background-color="blue"/)
    expect(html).toMatch(/<td\b[^>]*data-background-color="pink"/)
  })

  it("emits inline background styles on header and body cells", () => {
    // Arrange
    editor = createEditor(
      tableDoc({
        headerColor: "green",
        bodyColor: "pink",
      }),
    )

    // Act
    const html = editor.getHTML()

    // Assert
    expect(html).toMatch(/<th\b[^>]*data-background-color="green"/)
    expect(html).toMatch(/<th\b[^>]*style="[^"]*background-color:/)
    expect(html).toMatch(/<td\b[^>]*data-background-color="pink"/)
    expect(html).toMatch(/<td\b[^>]*style="[^"]*background-color:/)
  })
})
