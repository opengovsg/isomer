import type { IsomerSchema } from "@opengovsg/isomer-components"
import type { Node as PMNode } from "@tiptap/pm/model"
import type { JSONContent } from "@tiptap/react"
import { schema } from "@opengovsg/isomer-components"
import { Editor } from "@tiptap/react"
import { afterEach, describe, expect, it } from "vitest"
import { ajv } from "~/utils/ajv"

import { BASE_EXTENSIONS, PROSE_EXTENSIONS } from "../constants"

const pageSchemaValidator = ajv.compile<IsomerSchema>(schema)

const p = (text: string): JSONContent => ({
  type: "paragraph",
  content: [{ type: "text", text }],
})
const li = (...content: JSONContent[]): JSONContent => ({
  type: "listItem",
  content,
})
const ol = (...content: JSONContent[]): JSONContent => ({
  type: "orderedList",
  content,
})

let editor: Editor | undefined
afterEach(() => editor?.destroy())

const createEditor = (...content: JSONContent[]) => {
  editor = new Editor({
    extensions: [...BASE_EXTENSIONS, ...PROSE_EXTENSIONS],
    content: { type: "prose", content },
  })
  return editor
}

const show = (node: PMNode): string =>
  node.type.name === "paragraph"
    ? `p(${node.textContent})`
    : `${node.type.name}[${node.content.content.map(show).join(", ")}]`
const doc = (e: Editor) => e.state.doc.content.content.map(show).join(" | ")

const caretAtStartOf = (e: Editor, text: string) => {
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
  e.commands.setTextSelection(found)
}

describe("list items that hold more than one paragraph", () => {
  it("loads a two-paragraph item without resetting the block, and saves it", () => {
    // Arrange / Act
    const e = createEditor(ol(li(p("one"), p("note")), li(p("two"))))

    // Assert
    expect(doc(e)).toBe(
      "orderedList[listItem[p(one), p(note)], listItem[p(two)]]",
    )
    const page = {
      version: "0.1.0",
      layout: "content",
      page: { contentPageHeader: { summary: "Lists", showThumbnail: false } },
      content: [e.getJSON() as JSONContent],
    } as IsomerSchema
    expect(
      pageSchemaValidator(page),
      JSON.stringify(pageSchemaValidator.errors),
    ).toBe(true)
  })
})

describe("Backspace guard (removed by the unnumbered-paragraphs PR)", () => {
  it("still nests a later item under the item above", () => {
    // Arrange
    const e = createEditor(ol(li(p("one")), li(p("two"))))
    caretAtStartOf(e, "two")

    // Act
    e.commands.keyboardShortcut("Backspace")

    // Assert
    expect(doc(e)).toBe(
      "orderedList[listItem[p(one), orderedList[listItem[p(two)]]]]",
    )
  })

  it("still joins the first sub-item's text onto the parent item", () => {
    // Arrange
    const e = createEditor(ol(li(p("one"), ol(li(p("a")), li(p("b"))))))
    caretAtStartOf(e, "a")

    // Act
    e.commands.keyboardShortcut("Backspace")

    // Assert
    expect(doc(e)).toBe(
      "orderedList[listItem[p(onea), orderedList[listItem[p(b)]]]]",
    )
  })

  it("still lifts the first item out of the list", () => {
    // Arrange
    const e = createEditor(ol(li(p("one")), li(p("two"))))
    caretAtStartOf(e, "one")

    // Act
    e.commands.keyboardShortcut("Backspace")

    // Assert
    expect(doc(e)).toBe("p(one) | orderedList[listItem[p(two)]]")
  })

  it("joins the lists, not the text, when the sub-list follows another sub-list", () => {
    // Arrange
    const e = createEditor(ol(li(p("one"), ol(li(p("a"))), ol(li(p("b"))))))
    caretAtStartOf(e, "b")

    // Act
    e.commands.keyboardShortcut("Backspace")

    // Assert
    expect(doc(e)).toBe(
      "orderedList[listItem[p(one), orderedList[listItem[p(a)], listItem[p(b)]]]]",
    )
  })

  it("Shift+Backspace and Mod+Backspace are guarded too", () => {
    for (const key of ["Shift-Backspace", "Mod-Backspace"]) {
      // Arrange
      const e = createEditor(ol(li(p("one")), li(p("two"))))
      caretAtStartOf(e, "two")

      // Act
      e.commands.keyboardShortcut(key)

      // Assert
      expect(doc(e), key).toBe(
        "orderedList[listItem[p(one), orderedList[listItem[p(two)]]]]",
      )
      e.destroy()
    }
  })
})

describe("Delete guard (removed by the unnumbered-paragraphs PR)", () => {
  const caretAtEndOf = (e: Editor, text: string) => {
    caretAtStartOf(e, text)
    e.commands.setTextSelection(e.state.selection.from + text.length)
  }

  it.each(["Delete", "Mod-Delete"])(
    "%s at the end of an item joins the next item's text onto this line",
    (key) => {
      // Arrange
      const e = createEditor(ol(li(p("one")), li(p("two"))))
      caretAtEndOf(e, "one")

      // Act
      e.commands.keyboardShortcut(key)

      // Assert
      expect(doc(e)).toBe("orderedList[listItem[p(onetwo)]]")
    },
  )

  it("leaves Delete before a paragraph after the list to the default", () => {
    // Arrange
    const e = createEditor(ol(li(p("one"))), p("body"))
    caretAtEndOf(e, "one")

    // Act
    e.commands.keyboardShortcut("Delete")

    // Assert
    // Stock Delete wraps the paragraph into a new item, as before this change.
    expect(doc(e)).toBe("orderedList[listItem[p(one)], listItem[p(body)]]")
  })
})
