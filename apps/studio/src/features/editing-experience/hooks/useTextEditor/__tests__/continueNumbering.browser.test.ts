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
import { toggleContinueNumbering } from "../continueNumbering"

const p = (text: string): JSONContent => ({
  type: "paragraph",
  content: [{ type: "text", text }],
})
const li = (text: string, ...rest: JSONContent[]): JSONContent => ({
  type: "listItem",
  content: [p(text), ...rest],
})
const ol = (
  items: JSONContent[],
  attrs: Record<string, unknown> = {},
): JSONContent => ({ type: "orderedList", attrs, content: items })
const ul = (items: JSONContent[]): JSONContent => ({
  type: "unorderedList",
  content: items,
})

let editor: Editor | undefined
afterEach(() => editor?.destroy())

const createEditor = (...content: JSONContent[]) => {
  editor = new Editor({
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

const caretIn = (e: Editor, text: string) => {
  let found = -1
  e.state.doc.descendants((node, pos) => {
    if (found < 0 && node.isTextblock && node.textContent === text) {
      found = pos + 1
    }
  })
  if (found < 0) throw new Error(`No textblock with text "${text}"`)
  e.commands.setTextSelection(found)
}

const toggle = (e: Editor, text: string) => {
  caretIn(e, text)
  return toggleContinueNumbering(e)
}

// Start number of every ordered list, in document order.
const starts = (e: Editor) => {
  const result: number[] = []
  e.state.doc.descendants((node) => {
    if (node.type.name === "orderedList") {
      result.push(Number(node.attrs.start ?? 1))
    }
  })
  return result
}

describe("continue numbering from the previous list", () => {
  it("continues after the nearest numbered list above, past a paragraph", () => {
    // Arrange
    const e = createEditor(ol([li("a"), li("b")]), p("break"), ol([li("c")]))

    // Act
    toggle(e, "c")

    // Assert
    expect(starts(e)).toEqual([1, 3])
  })

  it("skips bullet lists in between", () => {
    // Arrange
    const e = createEditor(
      ol([li("a"), li("b")]),
      ul([li("bullet")]),
      ol([li("c")]),
    )

    // Act
    toggle(e, "c")

    // Assert
    expect(starts(e)).toEqual([1, 3])
  })

  it("follows a chain of continued lists", () => {
    // Arrange
    const e = createEditor(
      ol([li("a"), li("b")]),
      p("x"),
      ol([li("c")]),
      p("y"),
      ol([li("d")]),
    )

    // Act
    toggle(e, "c")
    toggle(e, "d")

    // Assert
    expect(starts(e)).toEqual([1, 3, 4])
  })

  it("updates automatically when the list above gains an item", () => {
    // Arrange
    const e = createEditor(
      ol([li("a"), li("b")]),
      p("break"),
      ol([li("c")], { continuePrevious: true, start: 3 }),
    )

    // Act
    caretIn(e, "b")
    e.commands.splitListItem("listItem")

    // Assert
    expect(starts(e)).toEqual([1, 4])
  })

  it("continues a sub-list from the previous sub-list in the same item", () => {
    // Arrange
    const e = createEditor(
      ol([li("one", ol([li("a"), li("b")]), p("note"), ol([li("c")]))]),
    )

    // Act
    toggle(e, "c")

    // Assert
    expect(starts(e)).toEqual([1, 1, 3])
  })

  it("starts at 1 when there is no numbered list above", () => {
    // Arrange
    const e = createEditor(p("intro"), ol([li("a")], { start: 5 }))

    // Act
    toggle(e, "a")

    // Assert
    expect(starts(e)).toEqual([1])
  })

  it("clicking again returns the list to 1", () => {
    // Arrange
    const e = createEditor(
      ol([li("a"), li("b")]),
      p("break"),
      ol([li("c")], { continuePrevious: true, start: 3 }),
    )

    // Act
    toggle(e, "c")

    // Assert
    expect(starts(e)).toEqual([1, 1])
    expect(e.isActive("orderedList", { continuePrevious: true })).toBe(false)
    const flags: unknown[] = []
    e.state.doc.descendants((node) => {
      if (node.type.name === "orderedList")
        flags.push(node.attrs.continuePrevious)
    })
    expect(flags).toEqual([null, null])
  })

  it("numbers lists per table cell", () => {
    // Arrange
    const cell = (...content: JSONContent[]): JSONContent => ({
      type: "tableCell",
      content,
    })
    const e = createEditor({
      type: "table",
      attrs: { caption: "Cells" },
      content: [
        {
          type: "tableRow",
          content: [
            cell(ol([li("a1"), li("a2")]), p("x"), ol([li("a3")])),
            cell(ol([li("b1"), li("b2")])),
          ],
        },
      ],
    })

    // Act
    toggle(e, "b1")
    toggle(e, "a3")

    // Assert
    expect(starts(e)).toEqual([1, 3, 1])
  })

  it("undoes turning it on in one step", () => {
    // Arrange
    const e = createEditor(ol([li("a"), li("b")]), p("break"), ol([li("c")]))
    toggle(e, "c")

    // Act
    e.commands.undo()

    // Assert
    expect(starts(e)).toEqual([1, 1])
    expect(e.isActive("orderedList", { continuePrevious: true })).toBe(false)
  })

  it("with a selection across two lists, only changes the list where it starts", () => {
    // Arrange
    const e = createEditor(
      ol([li("a"), li("b")]),
      p("x"),
      ol([li("c")]),
      p("y"),
      ol([li("d")]),
    )
    caretIn(e, "c")
    const from = e.state.selection.from
    caretIn(e, "d")
    e.commands.setTextSelection({ from, to: e.state.selection.from })

    // Act
    toggleContinueNumbering(e)

    // Assert
    expect(starts(e)).toEqual([1, 3, 1])
  })

  it("with a range from a plain list into a continued one, turns it on for the first list", () => {
    // Arrange
    const e = createEditor(
      ol([li("a"), li("b")]),
      p("x"),
      ol([li("c")]),
      p("y"),
      ol([li("d")], { continuePrevious: true, start: 4 }),
    )
    caretIn(e, "c")
    const from = e.state.selection.from
    caretIn(e, "d")
    e.commands.setTextSelection({ from, to: e.state.selection.from })

    // Act
    toggleContinueNumbering(e)

    // Assert
    expect(starts(e)).toEqual([1, 3, 4])
  })

  it("replaces a non-numeric start with 1", () => {
    // Arrange
    const e = createEditor(ol([li("a")], { start: Number.NaN }))

    // Act
    caretIn(e, "a")
    e.commands.insertContent("!")

    // Assert
    let start: unknown
    e.state.doc.descendants((node) => {
      if (node.type.name === "orderedList") start = node.attrs.start
    })
    expect(start).toBe(1)
  })

  it("leaves a typed start number alone", () => {
    // Arrange
    const e = createEditor(
      ol([li("a")]),
      p("break"),
      ol([li("c")], { start: 7 }),
    )

    // Act
    caretIn(e, "break")
    e.commands.insertContent("!")

    // Assert
    expect(starts(e)).toEqual([1, 7])
  })

  it("does nothing outside a numbered list", () => {
    // Arrange
    const e = createEditor(p("plain"))

    // Act / Assert
    expect(toggle(e, "plain")).toBe(false)
  })
})
