import type { IsomerSchema } from "@opengovsg/isomer-components"
import type { JSONContent } from "@tiptap/react"
import { schema } from "@opengovsg/isomer-components"
import { TableRow } from "@tiptap/extension-table-row"
import { Editor } from "@tiptap/react"
import { afterEach, describe, expect, it } from "vitest"
import { ajv } from "~/utils/ajv"

import {
  BASE_EXTENSIONS,
  IsomerTable,
  IsomerTableCell,
  IsomerTableHeader,
  PROSE_EXTENSIONS,
} from "../constants"

const pageSchemaValidator = ajv.compile<IsomerSchema>(schema)

const EMPTY: JSONContent = { type: "prose", content: [{ type: "paragraph" }] }

const createEditor = (content: JSONContent = EMPTY) => {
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

// A real ClipboardEvent runs ProseMirror's whole paste pipeline, including
// any handlePaste props.
const paste = (editor: Editor, data: { text?: string; html?: string }) => {
  const clipboardData = new DataTransfer()
  if (data.text !== undefined) clipboardData.setData("text/plain", data.text)
  if (data.html !== undefined) clipboardData.setData("text/html", data.html)
  editor.view.dom.dispatchEvent(
    new ClipboardEvent("paste", {
      clipboardData,
      bubbles: true,
      cancelable: true,
    }),
  )
}

const docOf = (editor: Editor) => editor.getJSON() as JSONContent

// Compact view of the top-level blocks: lists as { list, start, items }.
const blocks = (editor: Editor) =>
  (docOf(editor).content ?? [])
    .map((node) => {
      if (node.type === "paragraph") {
        return (node.content ?? []).map((t) => t.text).join("")
      }
      const start = Number(node.attrs?.start ?? 1)
      return {
        list: node.type,
        ...(start > 1 ? { start } : {}),
        items: (node.content ?? []).map((item) =>
          (item.content?.[0]?.content ?? []).map((t) => t.text).join(""),
        ),
      }
    })
    .filter((block) => block !== "")

const pageWith = (prose: JSONContent) =>
  ({
    version: "0.1.0",
    layout: "content",
    page: { contentPageHeader: { summary: "Paste", showThumbnail: false } },
    content: [prose],
  }) as IsomerSchema

const expectSaveable = (editor: Editor) => {
  const page = pageWith(docOf(editor))
  expect(
    pageSchemaValidator(page),
    JSON.stringify(pageSchemaValidator.errors),
  ).toBe(true)
}

const ul = (...items: string[]) => ({ list: "unorderedList", items })
const ol = (items: string[], start?: number) => ({
  list: "orderedList",
  ...(start ? { start } : {}),
  items,
})

describe("pasting marker lines", () => {
  let editors: Editor[] = []
  const track = (editor: Editor) => {
    editors.push(editor)
    return editor
  }

  afterEach(() => {
    for (const editor of editors) editor.destroy()
    editors = []
    document.body.replaceChildren()
  })

  // Cases mirror the manual paste tests (P1-P17).
  it.each([
    ["P1 dashes", "- Apples\n- Bananas", [ul("Apples", "Bananas")]],
    [
      "P2 bullets",
      "• Apples\n• Bananas\n• Cherries",
      [ul("Apples", "Bananas", "Cherries")],
    ],
    [
      "P3 numbers",
      "1. Submit\n2. Wait\n3. Collect",
      [ol(["Submit", "Wait", "Collect"])],
    ],
    ["P4 single number", "1. Only one line", [ol(["Only one line"])]],
    ["P4b single dash", "- Only one line", [ul("Only one line")]],
    ["P5 start above 1", "3. Third\n4. Fourth", [ol(["Third", "Fourth"], 3)]],
    ["P6 skipped number", "1. One\n3. Three", [ol(["One"]), ol(["Three"], 3)]],
    [
      "P7 bullets then numbers",
      "- Apples\n- Bananas\n1. First\n2. Second",
      [ul("Apples", "Bananas"), ol(["First", "Second"])],
    ],
    [
      "P8 unmarked line splits",
      "- Apples\na note\n- Bananas",
      [ul("Apples"), "a note", ul("Bananas")],
    ],
    [
      "P9 list, text, list",
      "- A\n- B\na note\n- C\n- D",
      [ul("A", "B"), "a note", ul("C", "D")],
    ],
    [
      "P10 letters",
      "a. Alpha\nb. Beta\nc. Gamma",
      [ol(["Alpha", "Beta", "Gamma"])],
    ],
    ["P11 roman", "i. One\nii. Two\niii. Three", [ol(["One", "Two", "Three"])]],
    ["P12 single roman starts at 1", "I. Introduction", [ol(["Introduction"])]],
    ["P12b single letter", "c. Third", [ol(["Third"], 3)]],
    [
      "P14 years",
      "2023. A big year\n2024. Another one",
      ["2023. A big year", "2024. Another one"],
    ],
    ["P15 asterisks", "* Apples\n* Bananas", [ul("Apples", "Bananas")]],
    [
      "P16 skip splits lists",
      "1. A\n2. B\n5. C\n6. D",
      [ol(["A", "B"]), ol(["C", "D"], 5)],
    ],
    [
      "P17 restart splits lists",
      "1. A\n2. B\n1. C\n2. D",
      [ol(["A", "B"]), ol(["C", "D"])],
    ],
  ])("%s", (_, text, expected) => {
    // Arrange
    const editor = track(createEditor())

    // Act
    paste(editor, { text })

    // Assert
    expect(blocks(editor)).toEqual(expected)
    expectSaveable(editor)
  })

  // Lists as { ul | ol: items }, where an item with sub-lists is
  // { text: [sub-lists] }; paragraphs as text.
  const nested = (editor: Editor) => {
    const shape = (node: JSONContent): unknown => {
      if (node.type === "paragraph") {
        return (node.content ?? []).map((t) => t.text).join("")
      }
      const items = (node.content ?? []).map((item) => {
        const [paragraph, ...subLists] = item.content ?? []
        const text = (paragraph?.content ?? []).map((t) => t.text).join("")
        return subLists.length ? { [text]: subLists.map(shape) } : text
      })
      return node.type === "orderedList" ? { ol: items } : { ul: items }
    }
    return (docOf(editor).content ?? []).map(shape).filter((b) => b !== "")
  }

  it.each([
    [
      "P13 nests indented lines",
      "- Fruit\n  - Apples\n  - Pears",
      [{ ul: [{ Fruit: [{ ul: ["Apples", "Pears"] }] }] }],
    ],
    [
      "N1 returns to the top level",
      "- Fruit\n  - Apples\n  - Pears\n- Veg",
      [{ ul: [{ Fruit: [{ ul: ["Apples", "Pears"] }] }, "Veg"] }],
    ],
    [
      "N2 never skips a level",
      "- A\n      - B\n  - C",
      [{ ul: [{ A: [{ ul: ["B", "C"] }] }] }],
    ],
    [
      "N3 treats an indented first line as the top level",
      "  - Apples\n- Fruit",
      [{ ul: ["Apples", "Fruit"] }],
    ],
    [
      "N4 keeps each level's own type, with tabs",
      "1. Fruit\n\t- Apples\n\t- Pears\n2. Veg",
      [{ ol: [{ Fruit: [{ ul: ["Apples", "Pears"] }] }, "Veg"] }],
    ],
    [
      "N5 joins a wrapped line onto its item",
      "- This item is long and\n  continues here\n- Next",
      [{ ul: ["This item is long and continues here", "Next"] }],
    ],
    [
      "N6 still ends the list on an unindented line",
      "- Apples\nA note\n- Bananas",
      [{ ul: ["Apples"] }, "A note", { ul: ["Bananas"] }],
    ],
  ])("%s", (_, text, expected) => {
    // Arrange
    const editor = track(createEditor())

    // Act
    paste(editor, { text })

    // Assert
    expect(nested(editor)).toEqual(expected)
    expectSaveable(editor)
  })

  it("N7 ignores indentation in HTML pastes", () => {
    // Arrange
    const editor = track(createEditor())

    // Act
    paste(editor, { html: "<p>- A</p><p>  - B</p>", text: "- A\n  - B" })

    // Assert
    expect(nested(editor)).toEqual([{ ul: ["A", "B"] }])
  })

  it("H1 converts HTML paragraphs and keeps marks", () => {
    // Arrange
    const editor = track(createEditor())

    // Act
    paste(editor, {
      html: "<p>• <strong>Apples</strong> are red</p><p>• Bananas are yellow</p>",
    })

    // Assert
    expect(blocks(editor)).toEqual([ul("Apples are red", "Bananas are yellow")])
    const firstItem = docOf(editor).content?.[0]?.content?.[0]
    expect(firstItem?.content?.[0]?.content?.[0]?.marks).toEqual([
      { type: "bold" },
    ])
  })

  it("H2 converts a single numbered line from HTML", () => {
    // Arrange
    const editor = track(createEditor())

    // Act
    paste(editor, { html: "<p>1. foo</p>", text: "1. foo" })

    // Assert
    expect(blocks(editor)).toEqual([ol(["foo"])])
  })

  it("U1 undoes the whole paste in one step", () => {
    // Arrange
    const editor = track(createEditor())
    paste(editor, { text: "- Apples\n- Bananas" })

    // Act
    editor.commands.undo()

    // Assert
    expect(blocks(editor)).toEqual([])
  })

  const bulletList = (...texts: string[]): JSONContent => ({
    type: "prose",
    content: [
      {
        type: "unorderedList",
        content: texts.map((text) => ({
          type: "listItem",
          content: [
            {
              type: "paragraph",
              content: text ? [{ type: "text", text }] : [],
            },
          ],
        })),
      },
    ],
  })

  it("L1 adds pasted marker lines as items of the list the cursor is in", () => {
    // Arrange
    const editor = track(createEditor(bulletList("Existing")))
    editor.commands.setTextSelection(editor.state.doc.content.size - 3)

    // Act
    paste(editor, { text: "• Apples\n• Bananas\n• Cherries" })

    // Assert
    expect(blocks(editor)).toEqual([
      ul("Existing", "Apples", "Bananas", "Cherries"),
    ])
    expectSaveable(editor)
  })

  it("L2 fills an empty list item with the pasted items", () => {
    // Arrange
    const editor = track(createEditor(bulletList("Existing", "")))
    editor.commands.setTextSelection(editor.state.doc.content.size - 3)

    // Act
    paste(editor, { text: "- Apples\n- Bananas" })

    // Assert
    expect(blocks(editor)).toEqual([ul("Existing", "Apples", "Bananas")])
    expectSaveable(editor)
  })

  it("L3 leaves a mixed paste inside a list to the default behaviour", () => {
    // Arrange
    const editor = track(createEditor(bulletList("Existing")))
    editor.commands.setTextSelection(editor.state.doc.content.size - 3)

    // Act
    paste(editor, { text: "- Apples\na note" })

    // Assert
    expect(editor.getText()).toContain("- Apples")
    expect(editor.getText()).toContain("a note")
    expectSaveable(editor)
  })

  const numberedList = (...texts: string[]): JSONContent => ({
    type: "prose",
    content: [
      {
        type: "orderedList",
        content: texts.map((text) => ({
          type: "listItem",
          content: [
            {
              type: "paragraph",
              content: text ? [{ type: "text", text }] : [],
            },
          ],
        })),
      },
    ],
  })
  // Position at the end of the n-th (0-based) top-level item's paragraph.
  const endOfItem = (editor: Editor, n: number) => {
    let pos = -1
    editor.state.doc.firstChild?.forEach((item, offset, index) => {
      if (index === n) pos = 1 + offset + 1 + 1 + item.firstChild!.content.size
    })
    return pos
  }

  it("L4 splits the list at the cursor when pasted mid-item", () => {
    // Arrange
    const editor = track(createEditor(bulletList("Existing")))
    editor.commands.setTextSelection(3 + "Exis".length)

    // Act
    paste(editor, { text: "- Apples\n- Bananas" })

    // Assert
    expect(blocks(editor)).toEqual([ul("Exis", "Apples", "Bananas", "ting")])
  })

  it("L5 keeps bullets as bullets inside a numbered list, and keeps numbering", () => {
    // Arrange
    const editor = track(createEditor(numberedList("One", "Two", "Three")))
    editor.commands.setTextSelection(endOfItem(editor, 0))

    // Act
    paste(editor, { text: "- Apples\n- Bananas" })

    // Assert
    expect(blocks(editor)).toEqual([
      ol(["One"]),
      ul("Apples", "Bananas"),
      ol(["Two", "Three"], 2),
    ])
    expectSaveable(editor)
  })

  it("L6 adds bullets after the last numbered item", () => {
    // Arrange
    const editor = track(createEditor(numberedList("One", "Two")))
    editor.commands.setTextSelection(endOfItem(editor, 1))

    // Act
    paste(editor, { text: "- Apples\n- Bananas" })

    // Assert
    expect(blocks(editor)).toEqual([
      ol(["One", "Two"]),
      ul("Apples", "Bananas"),
    ])
  })

  it("L7 replaces an empty numbered item with the pasted bullets", () => {
    // Arrange
    const editor = track(createEditor(numberedList("One", "", "Three")))
    editor.commands.setTextSelection(endOfItem(editor, 1))

    // Act
    paste(editor, { text: "- Apples\n- Bananas" })

    // Assert
    expect(blocks(editor)).toEqual([
      ol(["One"]),
      ul("Apples", "Bananas"),
      ol(["Three"], 3),
    ])
  })

  it("L8 adds numbered lines to a numbered list as new items", () => {
    // Arrange
    const editor = track(createEditor(numberedList("One")))
    editor.commands.setTextSelection(endOfItem(editor, 0))

    // Act
    paste(editor, { text: "1. Two\n2. Three" })

    // Assert
    expect(blocks(editor)).toEqual([ol(["One", "Two", "Three"])])
  })

  it("L9 undoes a paste into a list in one step", () => {
    // Arrange
    const editor = track(createEditor(numberedList("One", "Two")))
    editor.commands.setTextSelection(endOfItem(editor, 0))
    paste(editor, { text: "- Apples\n- Bananas" })

    // Act
    editor.commands.undo()

    // Assert
    expect(blocks(editor)).toEqual([ol(["One", "Two"])])
  })

  it("L10 keeps nesting when pasted into a list", () => {
    // Arrange
    const editor = track(createEditor(bulletList("Existing")))
    editor.commands.setTextSelection(editor.state.doc.content.size - 3)

    // Act
    paste(editor, { text: "- Apples\n  - Red\n- Bananas" })

    // Assert
    expect(nested(editor)).toEqual([
      { ul: ["Existing", { Apples: [{ ul: ["Red"] }] }, "Bananas"] },
    ])
    expectSaveable(editor)
  })

  // Each indent opens a level, so a staircase paste nests deeply. List item
  // content is validated with a discriminator, so this stays fast; with an
  // anyOf, Ajv's allErrors doubled the work per level (about 1.5s at depth 20).
  it("D1 keeps a deeply nested paste saveable and quick to validate", () => {
    // Arrange
    const editor = track(createEditor())
    const text = Array.from(
      { length: 20 },
      (_, i) => " ".repeat(i) + (i % 2 ? "1. x" : "- x"),
    ).join("\n")
    paste(editor, { text })
    const page = pageWith(docOf(editor))
    pageSchemaValidator(page)

    // Act
    const started = performance.now()
    const valid = pageSchemaValidator(page)
    const elapsed = performance.now() - started

    // Assert
    expect(valid, JSON.stringify(pageSchemaValidator.errors)).toBe(true)
    expect(elapsed).toBeLessThan(50)
  })

  it("D2 still rejects a nested list item holding a node lists don't allow", () => {
    // Arrange
    const leaf: JSONContent = {
      type: "listItem",
      content: [{ type: "heading", attrs: { level: 2 }, content: [] }],
    }
    const prose: JSONContent = {
      type: "prose",
      content: [
        {
          type: "unorderedList",
          content: [
            {
              type: "listItem",
              content: [
                { type: "paragraph", content: [{ type: "text", text: "a" }] },
                { type: "orderedList", content: [leaf] },
              ],
            },
          ],
        },
      ],
    }

    // Act
    const valid = pageSchemaValidator(pageWith(prose))

    // Assert
    expect(valid).toBe(false)
  })

  it("T1 pastes a numbered list into a table cell", () => {
    // Arrange
    const editor = track(
      createEditor({
        type: "prose",
        content: [
          {
            type: "table",
            attrs: { caption: "Steps" },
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
      }),
    )
    editor.commands.setTextSelection(4)

    // Act
    paste(editor, { text: "1. Submit\n2. Wait" })

    // Assert
    const cell = docOf(editor).content?.[0]?.content?.[0]?.content?.[0]
    expect(cell?.content?.some((node) => node.type === "orderedList")).toBe(
      true,
    )
    expectSaveable(editor)
  })
})
