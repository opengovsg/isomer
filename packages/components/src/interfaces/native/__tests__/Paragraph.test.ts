import { Value } from "@sinclair/typebox/value"
import { describe, expect, it } from "vitest"

import { ParagraphSchema } from "../Paragraph"

const withIndent = (indent: unknown) => ({
  type: "paragraph",
  attrs: { indent },
})

describe("ParagraphSchema indent", () => {
  it("accepts indent null from TipTap defaults", () => {
    expect(Value.Check(ParagraphSchema, withIndent(null))).toBe(true)
  })

  it("accepts one step of indentation", () => {
    expect(Value.Check(ParagraphSchema, withIndent(1))).toBe(true)
  })

  it("rejects deeper indentation", () => {
    expect(Value.Check(ParagraphSchema, withIndent(2))).toBe(false)
  })
})
