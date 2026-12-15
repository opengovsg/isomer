import { Value } from "@sinclair/typebox/value"
import { describe, expect, it } from "vitest"

import { OrderedListSchema } from "../OrderedList"

// Only the attrs: list item content uses a discriminator, which Value.Check
// doesn't support (Studio validates the whole schema with Ajv).
const check = (attrs: Record<string, unknown>) =>
  Value.Check(OrderedListSchema.properties.attrs, attrs)

describe("OrderedListSchema continuePrevious", () => {
  it("accepts continuePrevious null from TipTap defaults", () => {
    expect(check({ continuePrevious: null })).toBe(true)
  })

  it("accepts a continued list with its computed start", () => {
    expect(check({ continuePrevious: true, start: 4 })).toBe(true)
  })

  it("rejects a non-boolean value", () => {
    expect(check({ continuePrevious: "yes" })).toBe(false)
  })
})
