import type { Extensions, JSONContent } from "@tiptap/react"
import { ProseSchema, schema } from "@opengovsg/isomer-components"
import { createNodeFromContent, getSchema } from "@tiptap/react"
import Ajv2019 from "ajv/dist/2019"
import { describe, expect, it } from "vitest"

import { TEXT_EDITOR_EXTRA_EXTENSIONS } from "../constants"
import {
  EDITOR_EXTENSIONS_BY_FORMAT,
  withBaseExtensions,
} from "../editorExtensions"

// The page schema and Studio's editors must agree on what rich text holds:
// content the schema accepts but an editor cannot load gets reset on open.

const text = (value: string, marks?: unknown[]) => ({
  type: "text",
  text: value,
  ...(marks && { marks }),
})
const paragraph = { type: "paragraph", content: [text("Hello")] }
const listItem = { type: "listItem", content: [paragraph] }

const NODES = {
  paragraph,
  heading: { type: "heading", attrs: { level: 2 }, content: [text("Title")] },
  divider: { type: "divider" },
  orderedList: { type: "orderedList", content: [listItem] },
  unorderedList: { type: "unorderedList", content: [listItem] },
  listStartingWithList: {
    type: "unorderedList",
    content: [
      {
        type: "listItem",
        content: [{ type: "unorderedList", content: [listItem] }],
      },
    ],
  },
  table: {
    type: "table",
    attrs: { caption: "Fees" },
    content: [
      {
        type: "tableRow",
        content: [{ type: "tableHeader", content: [paragraph] }],
      },
    ],
  },
  codeMark: { type: "paragraph", content: [text("x", [{ type: "code" }])] },
  boldHeading: {
    type: "heading",
    attrs: { level: 2 },
    content: [text("Title", [{ type: "bold" }])],
  },
}

interface PageSchema {
  components: {
    complex: Record<string, { properties: Record<string, object> }>
  }
}
const { components } = schema as unknown as PageSchema
const blockProse = (block: string, field: string) =>
  components.complex[block]!.properties[field]!

const EDITORS: [string, object, Extensions][] = [
  // The prose block opens in the full editor, with tables.
  ["prose block", ProseSchema, TEXT_EDITOR_EXTRA_EXTENSIONS],
  [
    "contentpic",
    blockProse("contentpic", "content"),
    EDITOR_EXTENSIONS_BY_FORMAT.contentpic,
  ],
  [
    "callout",
    blockProse("callout", "content"),
    EDITOR_EXTENSIONS_BY_FORMAT.callout,
  ],
  [
    "accordion",
    blockProse("accordion", "details"),
    EDITOR_EXTENSIONS_BY_FORMAT.accordion,
  ],
]

// Throws where an editor would reset the content.
const editorAccepts = (extensions: Extensions, content: unknown) => {
  try {
    createNodeFromContent(
      { type: "prose", content: [content] } as JSONContent,
      getSchema(withBaseExtensions(extensions)),
      { errorOnInvalidContent: true },
    )
    return true
  } catch {
    return false
  }
}

describe.each(EDITORS)("%s", (_name, proseSchema, extensions) => {
  // Its own instance: the shared one already holds the prose schema's $id.
  const { $id: _id, ...rest } = proseSchema as { $id?: string }
  const schemaAccepts = new Ajv2019({
    strict: false,
    logger: false,
    unicodeRegExp: false,
  }).compile({ ...rest, components })

  it.each(Object.entries(NODES))("agrees on %s", (_node, node) => {
    expect(editorAccepts(extensions, node)).toBe(
      schemaAccepts({ type: "prose", content: [structuredClone(node)] }),
    )
  })
})
