import type { JSONContent } from "@tiptap/react"
import { Table } from "@tiptap/extension-table"
import { TableCell } from "@tiptap/extension-table-cell"
import { TableHeader } from "@tiptap/extension-table-header"
import { TableRow } from "@tiptap/extension-table-row"
import { Editor } from "@tiptap/react"
import { afterEach, describe, expect, it } from "vitest"
import { page, userEvent } from "vitest/browser"
import "~/styles/tiptap.scss"

import {
  BASE_EXTENSIONS,
  IsomerHeading,
  PARAGRAPH_TYPE,
  PROSE_EXTENSIONS,
} from "../constants"

const TABLE_BLOCK: JSONContent = {
  type: "table",
  content: [
    {
      type: "tableRow",
      content: [
        {
          type: "tableHeader",
          content: [
            {
              type: "paragraph",
              content: [{ type: "text", text: "Header" }],
            },
          ],
        },
      ],
    },
  ],
}

const createEditor = (content: JSONContent) => {
  const element = document.createElement("div")
  document.body.append(element)

  const editor = new Editor({
    element,
    extensions: [
      ...BASE_EXTENSIONS,
      ...PROSE_EXTENSIONS,
      // TipTap's plain table, so a real <table> is drawn without Studio's
      // React caption wrapper (which needs a React-rendered editor).
      Table,
      TableRow,
      TableCell,
      TableHeader,
      IsomerHeading,
    ],
    content,
  })

  // Leave empty space under the content, like the Studio editor box has,
  // so there is somewhere below the table to click.
  editor.view.dom.style.paddingBottom = "80px"

  return editor
}

// Click in the empty space just under the table, the way an editor would.
const clickBelowTable = async (editor: Editor) => {
  // The table is the last block; find its element through the editor.
  const { doc } = editor.state
  const tablePos = doc.content.size - (doc.lastChild?.nodeSize ?? 0)
  const table = editor.view.nodeDOM(tablePos)
  if (!(table instanceof HTMLElement)) {
    throw new Error("Table not rendered")
  }

  const editorRect = editor.view.dom.getBoundingClientRect()
  const tableRect = table.getBoundingClientRect()

  await userEvent.click(page.elementLocator(editor.view.dom), {
    position: {
      x: tableRect.left - editorRect.left + 10,
      y: tableRect.bottom - editorRect.top + 30,
    },
  })
}

describe("Clicking below a table at the end of the field (ISOM-2914)", () => {
  let editor: Editor

  afterEach(() => {
    editor.destroy()
    document.body.replaceChildren()
  })

  it("shows a vertical blinking cursor below the table and keeps typing there", async () => {
    // Arrange
    editor = createEditor({
      type: "prose",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "before" }] },
        TABLE_BLOCK,
      ],
    })

    // Act
    await clickBelowTable(editor)

    // Assert: the cursor below the table is a vertical line that blinks...
    const cursor = editor.view.dom.querySelector(".ProseMirror-gapcursor")
    if (!cursor) {
      throw new Error("No cursor shown below the table")
    }
    const line = getComputedStyle(cursor, "::after")
    expect(parseFloat(line.height)).toBeGreaterThan(parseFloat(line.width))
    expect(line.borderLeftWidth).toBe("1px")
    expect(line.borderTopStyle).toBe("none")
    expect(line.animationName).toBe("ProseMirror-cursor-blink")

    // ...and typing carries on below the table
    await userEvent.keyboard("After")
    const json = editor.getJSON()
    expect(json.content?.map((node) => node.type)).toEqual([
      PARAGRAPH_TYPE,
      "table",
      PARAGRAPH_TYPE,
    ])
    expect(editor.state.doc.lastChild?.textContent).toBe("After")
  })
})
