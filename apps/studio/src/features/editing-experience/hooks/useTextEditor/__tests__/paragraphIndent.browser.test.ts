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
import { LEAVE_EDITOR_HINT } from "../paragraphIndent"

const p = (text = "", indent?: 1): JSONContent => ({
  type: "paragraph",
  ...(indent && { attrs: { indent } }),
  ...(text && { content: [{ type: "text", text }] }),
})
const ol = (...items: string[]): JSONContent => ({
  type: "orderedList",
  content: items.map((text) => ({ type: "listItem", content: [p(text)] })),
})

let editor: Editor | undefined
afterEach(() => {
  editor?.destroy()
  document.body.innerHTML = ""
})

const createEditor = (...content: JSONContent[]) => {
  const element = document.createElement("div")
  document.body.append(element)
  editor = new Editor({
    element,
    extensions: [
      ...BASE_EXTENSIONS,
      ...PROSE_EXTENSIONS,
      IsomerTable,
      TableRow,
      IsomerTableHeader,
      IsomerTableCell,
    ],
    content: { type: "prose", content },
  })
  return editor
}

// Caret at the start of the first paragraph whose text matches.
const caretAt = (e: Editor, text: string) => {
  let found = -1
  e.state.doc.descendants((node, pos) => {
    if (
      found < 0 &&
      node.type.name === "paragraph" &&
      node.textContent === text
    ) {
      found = pos + 1
    }
  })
  if (found < 0) throw new Error(`No paragraph with text "${text}"`)
  e.commands.setTextSelection(found)
}

// Real keydown on the editor; returns whether the browser default was blocked.
const press = (e: Editor, key: string, shiftKey = false) => {
  const event = new KeyboardEvent("keydown", {
    key,
    shiftKey,
    bubbles: true,
    cancelable: true,
  })
  e.view.dom.dispatchEvent(event)
  return event.defaultPrevented
}

const indents = (e: Editor): (1 | null)[] =>
  ((e.getJSON() as JSONContent).content ?? []).map(
    (node) => (node.attrs?.indent as 1 | null | undefined) ?? null,
  )

describe("indenting plain paragraphs", () => {
  it("K11 Tab indents a plain paragraph one step, and only one", () => {
    // Arrange
    const e = createEditor(p("one"), p("two"))
    caretAt(e, "two")

    // Act
    const blocked = press(e, "Tab")
    press(e, "Tab")

    // Assert
    expect(blocked).toBe(true)
    expect(indents(e)).toEqual([null, 1])
  })

  it("K11 Tab indents from the middle of the line too", () => {
    // Arrange
    const e = createEditor(p("one two"))
    caretAt(e, "one two")
    e.commands.setTextSelection(e.state.selection.from + 3)

    // Act
    press(e, "Tab")

    // Assert
    expect(indents(e)).toEqual([1])
  })

  it("K11 Tab indents every selected paragraph", () => {
    // Arrange
    const e = createEditor(p("one"), p("two"), p("three"))
    e.commands.setTextSelection({ from: 1, to: e.state.doc.content.size - 1 })

    // Act
    press(e, "Tab")

    // Assert
    expect(indents(e)).toEqual([1, 1, 1])
  })

  it("K12 Shift+Tab removes the indent", () => {
    // Arrange
    const e = createEditor(p("one", 1))
    caretAt(e, "one")

    // Act
    press(e, "Tab", true)

    // Assert
    expect(indents(e)).toEqual([null])
  })

  it("K5 Backspace at the start of an indented paragraph removes only the indent", () => {
    // Arrange
    const e = createEditor(p("one"), p("two", 1))
    caretAt(e, "two")

    // Act
    press(e, "Backspace")

    // Assert
    expect(e.getText()).toBe("one\n\ntwo")
    expect(indents(e)).toEqual([null, null])
  })

  it("K10 Tab in a later list item still nests it, without indenting anything", () => {
    // Arrange
    const e = createEditor(ol("one", "two"))
    caretAt(e, "two")

    // Act
    press(e, "Tab")

    // Assert
    const item = (e.getJSON() as JSONContent).content?.[0]?.content?.[0]
    expect(item?.content?.[1]?.type).toBe("orderedList")
    expect(JSON.stringify(e.getJSON())).not.toContain("\"indent\":1")
  })

  it("clears the indent when the paragraph becomes a list item", () => {
    // Arrange
    const e = createEditor(p("one", 1))
    caretAt(e, "one")

    // Act
    e.chain().focus().toggleOrderedList().run()

    // Assert
    const paragraph = (e.getJSON() as JSONContent).content?.[0]?.content?.[0]
      ?.content?.[0]
    expect(paragraph?.attrs?.indent ?? null).toBeNull()
  })

  it("clears an indent saved on a paragraph inside a table cell", () => {
    // Arrange
    const e = createEditor({
      type: "table",
      attrs: { caption: "Cells" },
      content: [
        {
          type: "tableRow",
          content: [{ type: "tableCell", content: [p("cell", 1)] }],
        },
      ],
    })
    caretAt(e, "cell")

    // Act
    e.commands.insertContent("!")

    // Assert
    let indent: unknown = "unset"
    e.state.doc.descendants((node) => {
      if (node.type.name === "paragraph") indent = node.attrs.indent
    })
    expect(indent).toBeNull()
  })
})

describe("leaving the editor by keyboard", () => {
  it("K14 Tab that nothing uses (first list item) stays in the editor", () => {
    // Arrange
    const e = createEditor(ol("one"))
    caretAt(e, "one")

    // Act
    const blocked = press(e, "Tab")

    // Assert
    expect(blocked).toBe(true)
  })

  it("K15 Esc then Tab lets the browser move focus and changes nothing", () => {
    // Arrange
    const e = createEditor(p("one"))
    caretAt(e, "one")

    // Act
    const escBlocked = press(e, "Escape")
    const tabBlocked = press(e, "Tab")

    // Assert
    expect(escBlocked).toBe(false)
    expect(tabBlocked).toBe(false)
    expect(indents(e)).toEqual([null])
  })

  it("K15 Esc then Shift+Tab leaves backwards, even though Shift is pressed first", () => {
    // Arrange
    const e = createEditor(p("one"))
    caretAt(e, "one")

    // Act
    press(e, "Escape")
    press(e, "Shift", true)
    const blocked = press(e, "Tab", true)

    // Assert
    expect(blocked).toBe(false)
  })

  it("leaving the editor cancels a pending Esc", () => {
    // Arrange
    const e = createEditor(p("one"))
    caretAt(e, "one")

    // Act
    press(e, "Escape")
    e.view.dom.dispatchEvent(new FocusEvent("blur"))
    const blocked = press(e, "Tab")

    // Assert
    expect(blocked).toBe(true)
  })

  it("Esc only arms the next key: Esc, a letter, then Tab indents again", () => {
    // Arrange
    const e = createEditor(p("one"))
    caretAt(e, "one")

    // Act
    press(e, "Escape")
    press(e, "a")
    const tabBlocked = press(e, "Tab")

    // Assert
    expect(tabBlocked).toBe(true)
    expect(indents(e)).toEqual([1])
  })

  it("tells screen reader users how to leave", () => {
    // Arrange / Act
    const e = createEditor(p("one"))

    // Assert
    expect(e.view.dom.getAttribute("aria-description")).toBe(LEAVE_EDITOR_HINT)
  })
})
