import type { Node as PMNode } from "@tiptap/pm/model"
import type { JSONContent } from "@tiptap/react"
import { Editor } from "@tiptap/react"
import { afterEach, describe, expect, it } from "vitest"

import { BASE_EXTENSIONS, PROSE_EXTENSIONS } from "../constants"

const p = (text = ""): JSONContent => ({
  type: "paragraph",
  ...(text && { content: [{ type: "text", text }] }),
})
const li = (...content: JSONContent[]): JSONContent => ({
  type: "listItem",
  content,
})
const ol = (...content: JSONContent[]): JSONContent => ({
  type: "orderedList",
  content,
})
const ul = (...content: JSONContent[]): JSONContent => ({
  type: "unorderedList",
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

// Compact view of the document, e.g. orderedList[listItem[p(one), p(two)]].
const show = (node: PMNode): string =>
  node.type.name === "paragraph"
    ? `p(${node.textContent})`
    : `${node.type.name}[${node.content.content.map(show).join(", ")}]`
const doc = (e: Editor) => e.state.doc.content.content.map(show).join(" | ")

// Caret at the start (or end) of the nth paragraph whose text matches.
const caretIn = (e: Editor, text: string, { atEnd = false, nth = 0 } = {}) => {
  const found: number[] = []
  e.state.doc.descendants((node, pos) => {
    if (node.type.name === "paragraph" && node.textContent === text) {
      found.push(atEnd ? pos + 1 + node.content.size : pos + 1)
    }
  })
  e.commands.setTextSelection(found[nth] ?? -1)
}

describe("unnumbered paragraphs in list items", () => {
  it("K2 Backspace at the start of a later item makes it an unnumbered paragraph of the item above", () => {
    // Arrange
    const e = createEditor(ol(li(p("one")), li(p("two")), li(p("three"))))
    caretIn(e, "two")

    // Act
    e.commands.keyboardShortcut("Backspace")

    // Assert
    expect(doc(e)).toBe(
      "orderedList[listItem[p(one), p(two)], listItem[p(three)]]",
    )
  })

  it("K3 Backspace at the start of the first sub-item moves it into the parent item and splits the sub-list", () => {
    // Arrange
    const e = createEditor(ol(li(p("one"), ol(li(p("a")), li(p("b"))))))
    caretIn(e, "a")

    // Act
    e.commands.keyboardShortcut("Backspace")

    // Assert
    expect(doc(e)).toBe(
      "orderedList[listItem[p(one), p(a), orderedList[listItem[p(b)]]]]",
    )
  })

  it("K4 Backspace at the start of an unnumbered paragraph joins it onto the line above, even inside a sub-list", () => {
    // Arrange
    const e = createEditor(ol(li(p("one"), ol(li(p("a"))), p("extra"))))
    caretIn(e, "extra")

    // Act
    e.commands.keyboardShortcut("Backspace")

    // Assert
    expect(doc(e)).toBe(
      "orderedList[listItem[p(one), orderedList[listItem[p(aextra)]]]]",
    )
  })

  it("K6 Enter in an unnumbered paragraph adds another unnumbered paragraph", () => {
    // Arrange
    const e = createEditor(ol(li(p("one"), p("extra"))))
    caretIn(e, "extra", { atEnd: true })

    // Act
    e.commands.keyboardShortcut("Enter")

    // Assert
    expect(doc(e)).toBe("orderedList[listItem[p(one), p(extra), p()]]")
  })

  it("K6 Enter with text selected in an unnumbered paragraph replaces it and stays in the item", () => {
    // Arrange
    const e = createEditor(ol(li(p("one"), p("extra words"))))
    caretIn(e, "extra words")
    const start = e.state.selection.from
    e.commands.setTextSelection({ from: start, to: start + "extra".length })

    // Act
    e.commands.keyboardShortcut("Enter")

    // Assert
    expect(doc(e)).toBe("orderedList[listItem[p(one), p(), p( words)]]")
  })

  it("K7 Enter on an empty unnumbered paragraph starts the next numbered item", () => {
    // Arrange
    const e = createEditor(ol(li(p("one"), p("extra"), p()), li(p("two"))))
    caretIn(e, "", { nth: 0 })

    // Act
    e.commands.keyboardShortcut("Enter")

    // Assert
    expect(doc(e)).toBe(
      "orderedList[listItem[p(one), p(extra)], listItem[p()], listItem[p(two)]]",
    )
  })

  it("K8 Enter in a numbered paragraph still makes a new item", () => {
    // Arrange
    const e = createEditor(ol(li(p("one"))))
    caretIn(e, "one", { atEnd: true })

    // Act
    e.commands.keyboardShortcut("Enter")

    // Assert
    expect(doc(e)).toBe("orderedList[listItem[p(one)], listItem[p()]]")
  })

  it("K9 the numbered-list button on an unnumbered paragraph makes it its own item", () => {
    // Arrange
    const e = createEditor(ol(li(p("one"), p("extra"))))
    caretIn(e, "extra")

    // Act
    e.chain().focus().toggleOrderedList().run()

    // Assert
    expect(doc(e)).toBe("orderedList[listItem[p(one)], listItem[p(extra)]]")
  })

  it("K9 the bullet-list button on an unnumbered paragraph of a bullet list makes it its own item", () => {
    // Arrange
    const e = createEditor(ul(li(p("one"), p("extra"))))
    caretIn(e, "extra")

    // Act
    e.chain().focus().toggleBulletList().run()

    // Assert
    expect(doc(e)).toBe("unorderedList[listItem[p(one)], listItem[p(extra)]]")
  })

  it("K9 a selection beyond one unnumbered paragraph goes to the normal list toggle", () => {
    // Arrange
    const e = createEditor(ol(li(p("one"), p("x"), p("y"))))
    caretIn(e, "x")
    const from = e.state.selection.from
    caretIn(e, "y", { atEnd: true })
    e.commands.setTextSelection({ from, to: e.state.selection.from })

    // Act
    e.chain().focus().toggleOrderedList().run()

    // Assert: the stock toggle lifts the item out, rather than splitting at x only
    expect(doc(e)).not.toBe(
      "orderedList[listItem[p(one)], listItem[p(x), p(y)]]",
    )
  })

  it("K6/K7 Enter works the same in a bullet list", () => {
    // Arrange
    const e = createEditor(ul(li(p("one"), p("extra"))))
    caretIn(e, "extra", { atEnd: true })

    // Act
    e.commands.keyboardShortcut("Enter")
    e.commands.keyboardShortcut("Enter")

    // Assert
    expect(doc(e)).toBe(
      "unorderedList[listItem[p(one), p(extra)], listItem[p()]]",
    )
  })

  it("K4 Backspace in an unnumbered paragraph of a bullet list joins it onto the line above", () => {
    // Arrange
    const e = createEditor(ul(li(p("one"), p("extra"))))
    caretIn(e, "extra")

    // Act
    e.commands.keyboardShortcut("Backspace")

    // Assert
    expect(doc(e)).toBe("unorderedList[listItem[p(oneextra)]]")
  })

  it("the numbered-list button on a numbered paragraph still removes it from the list", () => {
    // Arrange
    const e = createEditor(ol(li(p("one"))))
    caretIn(e, "one")

    // Act
    e.chain().focus().toggleOrderedList().run()

    // Assert
    expect(doc(e)).toBe("p(one)")
  })
})
