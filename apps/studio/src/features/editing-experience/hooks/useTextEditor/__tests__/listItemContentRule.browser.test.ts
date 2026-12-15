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
