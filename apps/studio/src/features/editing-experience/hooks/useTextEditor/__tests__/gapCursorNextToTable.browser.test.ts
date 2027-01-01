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
  // Studio loads Tailwind's base styles, which zero browser paragraph margins.
  // Match that so paragraphs sit where they do in Studio.
  const reset = document.createElement("style")
  reset.textContent = "p { margin: 0; }"
  document.body.append(reset)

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

  // Leave empty space around the content, like the Studio editor box has,
  // so there is somewhere above and below the table to click.
  editor.view.dom.style.paddingTop = "40px"
  editor.view.dom.style.paddingBottom = "80px"

  return editor
}

const getTableElement = (editor: Editor) => {
  let tablePos = -1
  editor.state.doc.forEach((node, offset) => {
    if (tablePos === -1 && node.type.name === "table") {
      tablePos = offset
    }
  })
  const table = editor.view.nodeDOM(tablePos)
  if (!(table instanceof HTMLElement)) {
    throw new Error("Table not rendered")
  }
  return table
}

// Click in the empty space just above or below the table, the way an
// officer would.
const clickNextToTable = async (editor: Editor, side: "above" | "below") => {
  const editorRect = editor.view.dom.getBoundingClientRect()
  const tableRect = getTableElement(editor).getBoundingClientRect()
  const y =
    side === "below"
      ? tableRect.bottom - editorRect.top + 30
      : tableRect.top - editorRect.top - 20

  await userEvent.click(page.elementLocator(editor.view.dom), {
    position: { x: tableRect.left - editorRect.left + 10, y },
  })
}

// The drawn cursor: the gap cursor's line, as the officer sees it. Values are
// copied, since the live style empties once typing removes the cursor.
const getCursorLine = (editor: Editor) => {
  const cursor = editor.view.dom.querySelector(".ProseMirror-gapcursor")
  if (!cursor) {
    throw new Error("No cursor shown next to the table")
  }
  const line = getComputedStyle(cursor, "::after")
  const top = cursor.getBoundingClientRect().top + parseFloat(line.top)
  return {
    width: parseFloat(line.width),
    height: parseFloat(line.height),
    borderLeftWidth: line.borderLeftWidth,
    borderTopStyle: line.borderTopStyle,
    animationName: line.animationName,
    top,
    bottom: top + parseFloat(line.height),
  }
}

const expectVerticalBlinkingCursor = (
  cursor: ReturnType<typeof getCursorLine>,
) => {
  expect(cursor.height).toBeGreaterThan(cursor.width)
  expect(cursor.borderLeftWidth).toBe("1px")
  expect(cursor.borderTopStyle).toBe("none")
  expect(cursor.animationName).toBe("ProseMirror-cursor-blink")
}

const getParagraphRect = (editor: Editor, text: string) => {
  const paragraph = [...editor.view.dom.querySelectorAll("p")].find(
    (p) => p.textContent === text,
  )
  if (!paragraph) {
    throw new Error(`Paragraph "${text}" not found`)
  }
  return paragraph.getBoundingClientRect()
}

describe("Cursor next to a table (ISOM-2914)", () => {
  let editor: Editor

  afterEach(() => {
    editor.destroy()
    document.body.replaceChildren()
  })

  it("shows a vertical blinking cursor below the table, where typing goes", async () => {
    // Arrange
    editor = createEditor({
      type: "prose",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "before" }] },
        TABLE_BLOCK,
      ],
    })

    // Act
    await clickNextToTable(editor, "below")
    const cursor = getCursorLine(editor)
    await userEvent.keyboard("After")

    // Assert: a vertical blinking cursor...
    expectVerticalBlinkingCursor(cursor)
    // ...and the text lands below the table, on the cursor's line
    expect(editor.getJSON().content?.map((node) => node.type)).toEqual([
      PARAGRAPH_TYPE,
      "table",
      PARAGRAPH_TYPE,
    ])
    expect(editor.state.doc.lastChild?.textContent).toBe("After")
    const typed = getParagraphRect(editor, "After")
    expect(Math.abs(typed.top - cursor.top)).toBeLessThanOrEqual(1)
  })

  it("shows a vertical blinking cursor above the table without covering it", async () => {
    // Arrange
    editor = createEditor({ type: "prose", content: [TABLE_BLOCK] })

    // Act
    await clickNextToTable(editor, "above")
    const cursor = getCursorLine(editor)
    const tableTopWithCursor =
      getTableElement(editor).getBoundingClientRect().top
    await userEvent.keyboard("Intro")

    // Assert: a vertical blinking cursor that doesn't overlap the table...
    expectVerticalBlinkingCursor(cursor)
    expect(cursor.bottom).toBeLessThanOrEqual(tableTopWithCursor)
    // ...and the text lands above the table, on the cursor's line
    expect(editor.getJSON().content?.map((node) => node.type)).toEqual([
      PARAGRAPH_TYPE,
      "table",
    ])
    expect(editor.state.doc.firstChild?.textContent).toBe("Intro")
    const typed = getParagraphRect(editor, "Intro")
    expect(Math.abs(typed.top - cursor.top)).toBeLessThanOrEqual(1)
  })
})
