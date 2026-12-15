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
    ["P12 single roman stays text", "I. Introduction", ["I. Introduction"]],
    ["P12b a single lowercase letter", "c. Third", [ol(["Third"], 3)]],
    [
      "P12c letters keep their start",
      "c. Third\nd. Fourth",
      [ol(["Third", "Fourth"], 3)],
    ],
    [
      "P12d h, i, j are letters",
      "h. Eight\ni. Nine\nj. Ten",
      [ol(["Eight", "Nine", "Ten"], 8)],
    ],
    [
      "P12e a word that is a roman numeral",
      "Mix. Then stir",
      ["Mix. Then stir"],
    ],
    ["P12f an initial", "J. Tan, Director", ["J. Tan, Director"]],
    ["P12g a single x reads as roman", "x. Item", [ol(["Item"], 10)]],
    ["P12j uppercase stays text", "A. Lee\nB. Tan", ["A. Lee", "B. Tan"]],
    ["P12h a large roman numeral", "mmm. Item", ["mmm. Item"]],
    [
      "P12i an invalid roman numeral",
      "iiv. One\niv. Two",
      ["iiv. One", ol(["Two"], 4)],
    ],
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
    [
      "N8 letters with a nested roman list",
      "a. Fruit\n  i. Apples\n  ii. Pears\nb. Veg",
      [{ ol: [{ Fruit: [{ ol: ["Apples", "Pears"] }] }, "Veg"] }],
    ],
    [
      "N9 numbers with a nested letter list",
      "1. Fruit\n  a. Apples\n  b. Pears\n2. Veg",
      [{ ol: [{ Fruit: [{ ol: ["Apples", "Pears"] }] }, "Veg"] }],
    ],
    [
      "N10 letters with a nested bullet",
      "a. Fruit\n  - Apples\nb. Veg",
      [{ ol: [{ Fruit: [{ ul: ["Apples"] }] }, "Veg"] }],
    ],
    [
      "N11 roman numerals with a single nested letter",
      "i. One\n  a. Sub\nii. Two",
      [{ ol: [{ One: [{ ol: ["Sub"] }] }, "Two"] }],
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

  it.each([
    [
      "H3 a web page or Slack span",
      '<meta charset="utf-8"><span style="color: rgb(0, 0, 0);">- A</span>',
    ],
    [
      "H4 Google Docs",
      '<meta charset="utf-8"><b style="font-weight:normal;" id="docs-internal-guid-1"><span>- A</span></b>',
    ],
    ["H5 bare text", '<meta charset="utf-8">- A'],
  ])("%s: converts a single line copied as inline HTML", (_, html) => {
    // Arrange
    const editor = track(createEditor())

    // Act
    paste(editor, { html, text: "- A" })

    // Assert
    expect(blocks(editor)).toEqual([ul("A")])
  })

  it("H6 leaves ordinary inline HTML as text", () => {
    // Arrange
    const editor = track(
      createEditor({
        type: "prose",
        content: [
          { type: "paragraph", content: [{ type: "text", text: "Hello " }] },
        ],
      }),
    )
    editor.commands.focus("end")

    // Act
    paste(editor, { html: "<span>world</span>", text: "world" })

    // Assert
    expect(blocks(editor)).toEqual(["Hello world"])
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

    // Assert: a line has no marker, so nothing converts. Each pasted line
    // becomes its own item; the first joins the item the caret was in.
    expect(nested(editor)).toEqual([{ ul: ["Existing- Apples", "a note"] }])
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
    // Loose for busy CI runners; the anyOf schema took about 1.5s.
    expect(elapsed).toBeLessThan(500)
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

  it("L12 leaves the caret after the pasted items", () => {
    // Arrange
    const editor = track(createEditor(bulletList("One", "Two")))
    editor.commands.setTextSelection(endOfItem(editor, 0))

    // Act
    paste(editor, { text: "- Apples\n- Bananas" })
    editor.commands.insertContent("X")

    // Assert
    expect(blocks(editor)).toEqual([ul("One", "Apples", "BananasX", "Two")])
  })

  it("L13 leaves the caret after the pasted list when it splits", () => {
    // Arrange
    const editor = track(createEditor(numberedList("One", "Two", "Three")))
    editor.commands.setTextSelection(endOfItem(editor, 0))

    // Act
    paste(editor, { text: "- Apples\n- Bananas" })
    editor.commands.insertContent("X")

    // Assert
    expect(blocks(editor)).toEqual([
      ol(["One"]),
      ul("Apples", "BananasX"),
      ol(["Two", "Three"], 2),
    ])
  })

  it("L14 pastes in front of an item without leaving an empty bullet", () => {
    // Arrange
    const editor = track(createEditor(bulletList("One", "Two")))
    editor.commands.setTextSelection(endOfItem(editor, 1) - "Two".length)

    // Act
    paste(editor, { text: "- A\n- B" })
    editor.commands.insertContent("X")

    // Assert
    expect(blocks(editor)).toEqual([ul("One", "A", "BX", "Two")])
  })

  it("L15 splits in front of an item when the type differs", () => {
    // Arrange
    const editor = track(createEditor(numberedList("One", "Two")))
    editor.commands.setTextSelection(endOfItem(editor, 1) - "Two".length)

    // Act
    paste(editor, { text: "- A\n- B" })

    // Assert
    expect(blocks(editor)).toEqual([ol(["One"]), ul("A", "B"), ol(["Two"], 2)])
  })

  it("L16 links URLs pasted into a list", () => {
    // Arrange
    const editor = track(createEditor(bulletList("One")))
    editor.commands.setTextSelection(endOfItem(editor, 0))

    // Act
    paste(editor, { text: "- a\n- see https://www.gov.sg" })

    // Assert
    expect(JSON.stringify(docOf(editor))).toContain('"type":"link"')
  })

  it("L17 converts a single line copied as inline HTML into a list", () => {
    // Arrange
    const editor = track(createEditor(bulletList("One")))
    editor.commands.setTextSelection(endOfItem(editor, 0))

    // Act
    paste(editor, { html: "<span>- A</span>", text: "- A" })

    // Assert
    expect(blocks(editor)).toEqual([ul("One", "A")])
  })

  it("C1 keeps marker lines as text where a list can't go", () => {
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
                  { type: "tableHeader", content: [{ type: "paragraph" }] },
                ],
              },
            ],
          },
        ],
      }),
    )
    editor.commands.setTextSelection(4)

    // Act
    paste(editor, { text: "- a\n- b" })

    // Assert
    const doc = docOf(editor)
    expect(doc.content?.map((node) => node.type)).toEqual(["table"])
    expect(editor.getText()).toContain("- a")
    expectSaveable(editor)
  })

  it("C2 covers every node that can hold a paragraph", () => {
    // If this fails, a new container exists: add a paste test for it above.
    // Arrange
    const editor = track(createEditor())
    const { schema } = editor
    const paragraph = schema.nodes.paragraph

    // Act
    const containers = Object.values(schema.nodes)
      .filter((type) => paragraph && type.contentMatch.matchType(paragraph))
      .map((type) => type.name)
      .sort()

    // Assert
    expect(containers).toEqual([
      "listItem",
      "prose",
      "tableCell",
      "tableHeader",
    ])
  })

  it("W1 pastes plain lines into a list item as new items, not unnumbered paragraphs", () => {
    // Arrange
    const editor = track(createEditor(bulletList("Existing")))
    editor.commands.setTextSelection(editor.state.doc.content.size - 3)

    // Act
    paste(editor, { text: "Apples\nBananas\nCherries" })

    // Assert
    expect(blocks(editor)).toEqual([
      ul("ExistingApples", "Bananas", "Cherries"),
    ])
    expectSaveable(editor)
  })

  const item = (text: string, ...rest: JSONContent[]): JSONContent => ({
    type: "listItem",
    content: [
      { type: "paragraph", content: [{ type: "text", text }] },
      ...rest,
    ],
  })

  it("W2 pastes plain lines at the end of an item that has a sub-list", () => {
    // Arrange
    const editor = track(
      createEditor({
        type: "prose",
        content: [
          {
            type: "unorderedList",
            content: [
              item("Existing", {
                type: "unorderedList",
                content: [item("Sub")],
              }),
            ],
          },
        ],
      }),
    )
    editor.commands.setTextSelection(3 + "Existing".length)

    // Act
    paste(editor, { text: "Apples\nBananas" })

    // Assert
    expect(nested(editor)).toEqual([
      { ul: ["ExistingApples", { Bananas: [{ ul: ["Sub"] }] }] },
    ])
    expectSaveable(editor)
  })

  it("W3 pastes plain lines with the caret in an unnumbered paragraph", () => {
    // Arrange
    const editor = track(
      createEditor({
        type: "prose",
        content: [
          {
            type: "unorderedList",
            content: [
              item("Existing", {
                type: "paragraph",
                content: [{ type: "text", text: "Note" }],
              }),
            ],
          },
        ],
      }),
    )
    editor.commands.setTextSelection(editor.state.doc.content.size - 3)

    // Act
    paste(editor, { text: "Apples\nBananas" })

    // Assert
    expect(nested(editor)).toEqual([
      { ul: [{ Existing: ["NoteApples"] }, "Bananas"] },
    ])
    expectSaveable(editor)
  })

  it("W4 pastes a single plain line into a list item without splitting it", () => {
    // Arrange
    const editor = track(createEditor(bulletList("Existing", "Next")))
    editor.commands.setTextSelection(3 + "Existing".length)

    // Act
    paste(editor, { text: "Apples" })

    // Assert
    expect(blocks(editor)).toEqual([ul("ExistingApples", "Next")])
  })

  it("W5 pastes an HTML list into a list item", () => {
    // Arrange
    const editor = track(createEditor(bulletList("Existing")))
    editor.commands.setTextSelection(editor.state.doc.content.size - 3)

    // Act
    paste(editor, {
      html: "<ul><li><p>Apples</p></li><li><p>Bananas</p></li></ul>",
    })

    // Assert
    expect(nested(editor)).toEqual([{ ul: ["ExistingApples", "Bananas"] }])
    expectSaveable(editor)
  })

  it("W6 leaves plain lines outside a list as paragraphs", () => {
    // Arrange
    const editor = track(createEditor())

    // Act
    paste(editor, { text: "Apples\nBananas" })

    // Assert
    expect(blocks(editor)).toEqual(["Apples", "Bananas"])
  })

  it("W7 pastes paragraphs then a list into an item as items, with the list under the last", () => {
    // Arrange
    const editor = track(createEditor(bulletList("Existing")))
    editor.commands.setTextSelection(editor.state.doc.content.size - 3)

    // Act
    paste(editor, {
      html: "<p>Apples</p><p>Bananas</p><ul><li><p>Red</p></li></ul>",
    })

    // Assert
    expect(nested(editor)).toEqual([
      { ul: ["ExistingApples", { Bananas: [{ ul: ["Red"] }] }] },
    ])
    expectSaveable(editor)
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
  it("S1 replaces the whole document after Select All", () => {
    // Arrange
    const editor = track(
      createEditor({
        type: "prose",
        content: [
          { type: "paragraph", content: [{ type: "text", text: "Old" }] },
        ],
      }),
    )
    editor.commands.selectAll()

    // Act
    paste(editor, { text: "- Apples\n- Bananas" })

    // Assert
    expect(blocks(editor)).toEqual([ul("Apples", "Bananas")])
  })

  it("S2 pastes a URL bullet over selected text as a list, not a link", () => {
    // Arrange
    const editor = track(
      createEditor({
        type: "prose",
        content: [
          { type: "paragraph", content: [{ type: "text", text: "Old" }] },
        ],
      }),
    )
    editor.commands.setTextSelection({ from: 1, to: 4 })

    // Act
    paste(editor, { text: "- https://www.gov.sg" })

    // Assert
    expect(blocks(editor)).toEqual([ul("https://www.gov.sg")])
    expect(JSON.stringify(docOf(editor))).not.toContain('"Old"')
  })

  it("P18 keeps a list that starts at 0", () => {
    // Arrange
    const editor = track(createEditor())

    // Act
    paste(editor, { text: "0. Zero\n1. One" })

    // Assert
    const [list] = docOf(editor).content ?? []
    expect(list?.attrs?.start).toBe(0)
    expectSaveable(editor)
  })

  it("H7 splits marker lines joined by <br>", () => {
    // Arrange
    const editor = track(createEditor())

    // Act
    paste(editor, {
      html: "<p>Fruit:<br>- <em>Apples</em><br>- Bananas<br>ripe</p>",
    })

    // Assert
    expect(blocks(editor)).toEqual(["Fruit:", ul("Apples", "Bananasripe")])
  })

  it("H8 reads a marker that has its own formatting", () => {
    // Arrange
    const editor = track(createEditor())

    // Act
    paste(editor, {
      html: "<p><strong>1.</strong> First</p><p><strong>2.</strong> Second</p>",
    })

    // Assert
    expect(blocks(editor)).toEqual([ol(["First", "Second"])])
  })

  it("N12 doesn't read &nbsp; in HTML as indentation", () => {
    // Arrange
    const editor = track(createEditor())

    // Act
    paste(editor, { html: "<p>- A</p><p>&nbsp;&nbsp;- B</p>" })

    // Assert
    expect(blocks(editor)).toEqual([ul("A", "B")])
  })

  it("N13 stops nesting at 20 levels", () => {
    // Arrange
    const editor = track(createEditor())
    const text = Array.from(
      { length: 30 },
      (_, i) => " ".repeat(i) + "- x",
    ).join("\n")
    const depthOf = (node?: JSONContent): number =>
      node?.type === "unorderedList"
        ? 1 +
          Math.max(
            0,
            ...(node.content ?? []).map((item) =>
              depthOf(item.content?.at(-1)),
            ),
          )
        : 0

    // Act
    paste(editor, { text })

    // Assert
    expect(depthOf(docOf(editor).content?.[0])).toBe(20)
    expect(editor.getText().match(/x/g)).toHaveLength(30)
  })

  it("L18 leaves a paste with a divider into a list to the default behaviour", () => {
    // Arrange
    const editor = track(createEditor(bulletList("One")))
    editor.commands.setTextSelection(endOfItem(editor, 0))

    // Act
    paste(editor, { html: "<p>- A</p><hr><p>- B</p>" })

    // Assert
    expect(JSON.stringify(docOf(editor))).toContain('"divider"')
  })

  it.each([
    ["5. Five\n6. Six", [ol(["Five", "Six"], 5)]],
    ["1. A\n3. C", [ol(["A"]), ol(["C"], 3)]],
  ])("L19 keeps the numbering of %j pasted into bullets", (text, pasted) => {
    // Arrange
    const editor = track(createEditor(bulletList("One", "Two")))
    editor.commands.setTextSelection(endOfItem(editor, 0))

    // Act
    paste(editor, { text })

    // Assert
    expect(blocks(editor)).toEqual([ul("One"), ...pasted, ul("Two")])
  })

  it("L20 replaces a selection that runs from an empty item into the next", () => {
    // Arrange
    const editor = track(createEditor(numberedList("One", "", "Three")))
    editor.commands.setTextSelection({
      from: endOfItem(editor, 1),
      to: endOfItem(editor, 2) - 2,
    })

    // Act
    paste(editor, { text: "- Apples\n- Bananas" })

    // Assert
    expect(editor.getText()).not.toContain("Thr")
    expect(editor.getText()).toContain("Bananas")
    expectSaveable(editor)
  })

  it("L21 leaves the caret after the pasted items when they replace an item's text", () => {
    // Arrange
    const editor = track(createEditor(bulletList("One", "Two", "Three")))
    editor.commands.setTextSelection({
      from: endOfItem(editor, 1) - 3,
      to: endOfItem(editor, 1),
    })

    // Act
    paste(editor, { text: "- Apples\n- Bananas" })
    editor.commands.insertContent("X")

    // Assert
    expect(blocks(editor)[0]).toMatchObject({
      items: expect.arrayContaining(["BananasX", "Three"]),
    })
  })
})
