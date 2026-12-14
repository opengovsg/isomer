/// <reference types="vite/client" />
import type { JSONContent } from "@tiptap/react"
import { TableRow } from "@tiptap/extension-table-row"
import { Editor } from "@tiptap/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import {
  BASE_EXTENSIONS,
  IsomerTable,
  IsomerTableCell,
  IsomerTableHeader,
  PROSE_EXTENSIONS,
} from "../constants"
import { normalisePastedHtml } from "../pasteWordLists"

// Synthetic until replaced with real captures from a GSIB laptop.
const FIXTURES = import.meta.glob<string>("./fixtures/paste/*.html", {
  query: "?raw",
  import: "default",
  eager: true,
})
const fixture = (name: string) => {
  const html = FIXTURES[`./fixtures/paste/${name}.html`]
  if (html === undefined) throw new Error(`missing fixture ${name}`)
  return html
}

const createEditor = () => {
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
    content: { type: "prose", content: [{ type: "paragraph" }] },
  })
}

const pasteHtml = (editor: Editor, html: string) => {
  const clipboardData = new DataTransfer()
  clipboardData.setData("text/html", html)
  editor.view.dom.dispatchEvent(
    new ClipboardEvent("paste", {
      clipboardData,
      bubbles: true,
      cancelable: true,
    }),
  )
}

const textOf = (node?: JSONContent) =>
  (node?.content ?? []).map((child) => child.text ?? "").join("")

// Paragraphs as text; lists as { ul | ol: items }, where an item with a
// sub-list is { text: [sub-lists] }.
type Shape = string | { ul: unknown[] } | { ol: unknown[] }
const shape = (node: JSONContent): Shape => {
  if (node.type === "paragraph") return textOf(node)
  const items = (node.content ?? []).map((item) => {
    const [paragraph, ...subLists] = item.content ?? []
    const text = textOf(paragraph)
    return subLists.length ? { [text]: subLists.map(shape) } : text
  })
  return node.type === "orderedList" ? { ol: items } : { ul: items }
}

const pastedShape = (editor: Editor) =>
  ((editor.getJSON() as JSONContent).content ?? [])
    .map(shape)
    .filter((block) => block !== "")

const NESTED_BULLETS = [
  "Fruit we stock:",
  {
    ul: [
      { Apples: [{ ul: [{ Red: [{ ul: ["Fuji"] }] }, "Green"] }] },
      "Bananas",
    ],
  },
]
const NESTED_NUMBERS = [
  "How to apply:",
  {
    ol: [
      {
        "Submit the form": [
          {
            ol: [
              { "Fill in section A": [{ ol: ["Attach your NRIC"] }] },
              "Fill in section B",
            ],
          },
        ],
      },
      "Wait for approval",
    ],
  },
]
const MIXED = [
  {
    ol: [
      { "Prepare your documents": [{ ul: ["NRIC", "Latest payslip"] }] },
      "Book an appointment",
    ],
  },
  "Bring the originals.",
]

describe("pasting lists from Word", () => {
  let editors: Editor[] = []
  const track = (editor: Editor) => {
    editors.push(editor)
    return editor
  }

  afterEach(() => {
    for (const editor of editors) editor.destroy()
    editors = []
    document.body.replaceChildren()
    delete (window as { __pwned?: boolean }).__pwned
    vi.restoreAllMocks()
  })

  it.each([
    ["word-win.nested-bullets", NESTED_BULLETS],
    ["word-win.nested-numbers", NESTED_NUMBERS],
    ["word-win.mixed", MIXED],
    ["word-online.nested-bullets", NESTED_BULLETS],
    ["word-online.nested-numbers", NESTED_NUMBERS],
    ["word-online.mixed", MIXED],
  ])("rebuilds the nested list from %s", (name, expected) => {
    // Arrange
    const editor = track(createEditor())

    // Act
    pasteHtml(editor, fixture(name))

    // Assert
    expect(pastedShape(editor)).toEqual(expected)
  })

  it.each([
    "google-docs.nested-bullets",
    "google-docs.nested-numbers",
    "google-docs.mixed",
    "google-docs.supsub",
  ])("leaves %s HTML untouched", (name) => {
    // Arrange
    const html = fixture(name)

    // Act
    const result = normalisePastedHtml(html)

    // Assert
    expect(result).toBe(html)
  })

  it.each(["word-win.supsub", "word-online.supsub"])(
    "keeps superscript and subscript from %s",
    (name) => {
      // Arrange
      const editor = track(createEditor())

      // Act
      pasteHtml(editor, fixture(name))

      // Assert
      const marks = JSON.stringify(editor.getJSON())
      expect(marks).toContain('"type":"superscript"')
      expect(marks).toContain('"type":"subscript"')
    },
  )

  it("ignores the type attribute on pasted numbered lists", () => {
    // Arrange
    const editor = track(createEditor())

    // Act
    pasteHtml(editor, '<ol type="a"><li>One</li><li>Two</li></ol>')

    // Assert
    const list = (editor.getJSON() as JSONContent).content?.find(
      (node) => node.type === "orderedList",
    )
    expect(list?.attrs).not.toHaveProperty("type")
  })

  it("never builds pasted Word markup on the live page", () => {
    // Arrange
    const html =
      '<html xmlns:o="urn:schemas-microsoft-com:office:office"><body>' +
      "<p style='mso-list:l0 level1 lfo1'><![if !supportLists]><span style='mso-list:Ignore'>·</span><![endif]>" +
      '<img src="missing-image.png" onerror="window.__pwned = true">Apples</p>' +
      "<p style='mso-list:l0 level1 lfo1'><![if !supportLists]><span style='mso-list:Ignore'>·</span><![endif]>Bananas</p>" +
      "</body></html>"
    const createElement = vi.spyOn(document, "createElement")
    const setInnerHtml = vi.spyOn(Element.prototype, "innerHTML", "set")

    // Act
    const result = normalisePastedHtml(html)

    // Assert
    expect(createElement).not.toHaveBeenCalled()
    expect(setInnerHtml).not.toHaveBeenCalled()
    expect(result).toContain("<ul><li>")
    expect((window as { __pwned?: boolean }).__pwned).toBeUndefined()
  })
})
