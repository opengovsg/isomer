import { Value } from "@sinclair/typebox/value"
import { describe, expect, it } from "vitest"

import { OrderedListSchema } from "../OrderedList"
import { ParagraphSchema } from "../Paragraph"

const list = (attrs: Record<string, unknown>) => ({
  type: "orderedList",
  attrs,
  content: [
    {
      type: "listItem",
      content: [{ type: "paragraph", content: [{ type: "text", text: "a" }] }],
    },
  ],
})

const check = (value: unknown) =>
  Value.Check(OrderedListSchema, [ParagraphSchema], value)

describe("OrderedListSchema continuePrevious", () => {
  it("accepts continuePrevious null from TipTap defaults", () => {
    expect(check(list({ continuePrevious: null }))).toBe(true)
  })

  it("accepts a continued list with its computed start", () => {
    expect(check(list({ continuePrevious: true, start: 4 }))).toBe(true)
  })

  it("rejects a non-boolean value", () => {
    expect(check(list({ continuePrevious: "yes" }))).toBe(false)
  })
})
