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
import { rebuildWordLists } from "../pasteWordLists"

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

const MIXED = [
  {
    ol: [
      { "Prepare your documents": [{ ul: ["NRIC", "Latest payslip"] }] },
      "Book an appointment",
    ],
  },
  "Bring the originals.",
]

// Word desktop paragraphs: [level, marker, text, list id].
const wordDesktop = (...lines: [number, string, string, string?][]): string =>
  '<html xmlns:o="urn:schemas-microsoft-com:office:office"><body>' +
  lines
    .map(
      ([level, marker, text, id = "l0"]) =>
        `<p style='mso-list:${id} level${level} lfo1'><![if !supportLists]><span style='mso-list:Ignore'>${marker}</span><![endif]>${text}</p>`,
    )
    .join("") +
  "</body></html>"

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

  // One fixture per source, each standing in for a real clipboard capture.
  it.each(["word-win.mixed", "word-online.mixed"])(
    "rebuilds the nested list from %s",
    (name) => {
      // Arrange
      const editor = track(createEditor())

      // Act
      pasteHtml(editor, fixture(name))

      // Assert
      expect(pastedShape(editor)).toEqual(MIXED)
    },
  )

  it("leaves Google Docs HTML untouched", () => {
    // Arrange
    const html = fixture("google-docs.mixed")

    // Act
    const result = rebuildWordLists(html)

    // Assert
    expect(result).toBe(html)
  })

  it("keeps superscript and subscript inside rebuilt list items", () => {
    // Arrange
    const editor = track(createEditor())

    // Act
    pasteHtml(
      editor,
      wordDesktop([1, "·", "20 m<sup>2</sup>"], [1, "·", "H<sub>2</sub>O"]),
    )

    // Assert
    const json = JSON.stringify(editor.getJSON())
    expect(json).toContain('"type":"superscript"')
    expect(json).toContain('"type":"subscript"')
  })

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

  it("keeps siblings as siblings after a level jump", () => {
    // Arrange
    const editor = track(createEditor())

    // Act
    pasteHtml(
      editor,
      wordDesktop([1, "·", "A"], [3, "§", "B"], [3, "§", "C"], [2, "o", "D"]),
    )

    // Assert
    expect(pastedShape(editor)).toEqual([
      { ul: [{ A: [{ ul: ["B", "C", "D"] }] }] },
    ])
  })

  it("keeps a paste that starts mid-list at level 2 flat, then nests deeper", () => {
    // Arrange
    const editor = track(createEditor())

    // Act
    pasteHtml(
      editor,
      wordDesktop([2, "o", "X"], [2, "o", "Y"], [1, "·", "Z"], [2, "o", "W"]),
    )

    // Assert
    expect(pastedShape(editor)).toEqual([
      { ul: ["X", "Y", { Z: [{ ul: ["W"] }] }] },
    ])
  })

  it("nests a sub-level that Word gave a different list id", () => {
    // Arrange
    const editor = track(createEditor())

    // Act
    pasteHtml(
      editor,
      wordDesktop([1, "1.", "One"], [2, "a.", "Sub", "l1"], [1, "2.", "Two"]),
    )

    // Assert
    expect(pastedShape(editor)).toEqual([
      { ol: [{ One: [{ ol: ["Sub"] }] }, "Two"] },
    ])
  })

  it.each([
    ["(a)", "(b)"],
    ["(i)", "(ii)"],
  ])("keeps %s and %s numbering numbered", (first, second) => {
    // Arrange
    const editor = track(createEditor())

    // Act
    pasteHtml(editor, wordDesktop([1, first, "Alpha"], [1, second, "Beta"]))

    // Assert
    expect(pastedShape(editor)).toEqual([{ ol: ["Alpha", "Beta"] }])
  })

  it("removes Word's drawn number from a numbered heading", () => {
    // Act
    const result = rebuildWordLists(
      '<html xmlns:o="urn:schemas-microsoft-com:office:office"><body>' +
        "<h2 style='mso-list:l0 level1 lfo1'><![if !supportLists]><span style='mso-list:Ignore'>1.</span><![endif]>Introduction</h2>" +
        "<p style='mso-list:l1 level1 lfo2'><![if !supportLists]><span style='mso-list:Ignore'>·</span><![endif]>Item</p>" +
        "</body></html>",
    )

    // Assert
    expect(result).toContain(
      '<h2 style="mso-list:l0 level1 lfo1">Introduction</h2>',
    )
  })

  it("starts a new list when numbers switch to bullets at the same level", () => {
    // Arrange
    const editor = track(createEditor())

    // Act
    pasteHtml(
      editor,
      wordDesktop(
        [1, "1.", "Parent"],
        [2, "·", "Bullet"],
        [2, "a.", "Lettered"],
        [1, "·", "After"],
      ),
    )

    // Assert
    expect(pastedShape(editor)).toEqual([
      { ol: [{ Parent: [{ ul: ["Bullet"] }, { ol: ["Lettered"] }] }] },
      { ul: ["After"] },
    ])
  })

  it.each([
    ["Word desktop", wordDesktop([1, "3.", "Three"], [1, "4.", "Four"])],
    [
      "Word Online",
      '<div class="ListContainerWrapper"><ol start="3"><li data-aria-level="1" data-listid="1">Three</li></ol></div>' +
        '<div class="ListContainerWrapper"><ol start="4"><li data-aria-level="1" data-listid="1">Four</li></ol></div>',
    ],
  ])("keeps the starting number from %s", (_source, html) => {
    // Arrange
    const editor = track(createEditor())

    // Act
    pasteHtml(editor, html)

    // Assert
    const [list] = (editor.getJSON() as JSONContent).content ?? []
    expect(list?.attrs?.start).toBe(3)
    expect(shape(list ?? {})).toEqual({ ol: ["Three", "Four"] })
  })

  it("keeps text that shares a Word Online wrapper ahead of the list", () => {
    // Act
    const result = rebuildWordLists(
      '<div class="ListContainerWrapper"><p>Intro</p><ul><li data-aria-level="1" data-listid="1">Item</li></ul></div>',
    )

    // Assert
    expect(result).toMatch(/<p>Intro<\/p><ul><li[^>]*>Item<\/li><\/ul>/)
  })

  it("reads markers from mso-list: Ignore with a space", () => {
    // Act
    const result = rebuildWordLists(
      '<html xmlns:o="urn:schemas-microsoft-com:office:office"><body>' +
        "<p style='mso-list:l0 level1 lfo1'><span style='mso-list: Ignore'>1.</span>One</p>" +
        "</body></html>",
    )

    // Assert
    expect(result).toContain("<ol><li>One</li></ol>")
  })

  it.each([
    '<!--StartFragment--><tr><td data-aria-level="1">Cell</td></tr>',
    "<html xmlns:o=\"urn:schemas-microsoft-com:office:office\"><body><tr><td><p style='mso-list:l0 level1 lfo1'>Cell</p></td></tr></body></html>",
  ])("leaves a copied table fragment untouched: %s", (html) => {
    // Act, Assert
    expect(rebuildWordLists(html)).toBe(html)
  })

  it("reads markers from mso-list:Ignore when there are no conditional comments", () => {
    // Act
    const result = rebuildWordLists(
      '<html xmlns:o="urn:schemas-microsoft-com:office:office"><body>' +
        "<p style='mso-list:l0 level1 lfo1'><span style='mso-list:Ignore'>1.</span>One</p>" +
        "<p style='mso-list:l0 level1 lfo1'><span style='mso-list:Ignore'>2.</span>Two</p>" +
        "</body></html>",
    )

    // Assert
    expect(result).toContain("<ol><li>One</li><li>Two</li></ol>")
  })

  it.each([
    [
      "two items in one list",
      '<div class="ListContainerWrapper"><ul><li data-aria-level="1" data-listid="1">A</li><li data-aria-level="1" data-listid="1">B</li></ul></div>',
      ["A", "B"],
    ],
    [
      "a list straight in the body, with paragraphs around it",
      '<p>Intro</p><ul><li data-aria-level="1" data-listid="1">A</li><li data-aria-level="1" data-listid="1">B</li></ul><p>Outro</p>',
      ["Intro", "A", "B", "Outro"],
    ],
    [
      "a list in a table cell",
      '<table><tbody><tr><td><p>Cell text</p><ul><li data-aria-level="1" data-listid="1">A</li></ul></td></tr></tbody></table>',
      ["Cell text", "A"],
    ],
    [
      "two lists in one wrapper",
      '<div class="ListContainerWrapper"><ul><li data-aria-level="1" data-listid="1">A</li></ul><ul><li data-aria-level="1" data-listid="1">B</li></ul></div>',
      ["A", "B"],
    ],
  ])("keeps all content from Word Online: %s", (_, body, texts) => {
    // Act
    const result = rebuildWordLists(body)

    // Assert
    const doc = new DOMParser().parseFromString(result, "text/html")
    for (const text of texts) expect(doc.body.textContent).toContain(text)
    if (body.includes("<td>"))
      expect(doc.querySelector("td > ul > li")?.textContent).toBe("A")
    expect(doc.querySelectorAll("li")).toHaveLength(
      texts.filter((text) => text.length === 1).length,
    )
  })

  it("never builds pasted Word markup on the live page", async () => {
    // Arrange
    const html =
      '<html xmlns:o="urn:schemas-microsoft-com:office:office"><body>' +
      "<p style='mso-list:l0 level1 lfo1'><![if !supportLists]><span style='mso-list:Ignore'>·</span><![endif]>" +
      '<img src="missing-image.png" onerror="window.__pwned = true">Apples</p>' +
      "<p style='mso-list:l0 level1 lfo1'><![if !supportLists]><span style='mso-list:Ignore'>·</span><![endif]>Bananas</p>" +
      "</body></html>"
    const spies = [
      vi.spyOn(document, "createElement"),
      vi.spyOn(Element.prototype, "innerHTML", "set"),
      vi.spyOn(Element.prototype, "outerHTML", "set"),
      vi.spyOn(Element.prototype, "insertAdjacentHTML"),
      vi.spyOn(Range.prototype, "createContextualFragment"),
      vi.spyOn(document, "adoptNode"),
      vi.spyOn(document, "importNode"),
    ]

    // Act
    const result = rebuildWordLists(html)
    // onerror only fires after the image load fails, so give it time.
    await new Promise((resolve) => setTimeout(resolve, 200))

    // Assert
    for (const spy of spies) expect(spy).not.toHaveBeenCalled()
    expect(result).toContain("<ul><li>")
    expect((window as { __pwned?: boolean }).__pwned).toBeUndefined()
  })
})
