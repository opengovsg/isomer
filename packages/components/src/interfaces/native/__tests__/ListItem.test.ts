import { describe, expect, it } from "vitest"

import { ListItemSchema } from "../ListItem"

describe("ListItemSchema", () => {
  // Studio validates with Ajv `allErrors: true`. With an anyOf here, Ajv fully
  // validates a bullet list against the orderedList branch before matching
  // it, so validation time doubles at every level of nesting. The
  // discriminator makes Ajv pick the branch by `type` instead.
  it("picks the content branch by `type` with a discriminator", () => {
    // Arrange
    const contentItems = (
      ListItemSchema as unknown as {
        properties: { content: { items: Record<string, unknown> } }
      }
    ).properties.content.items

    // Assert
    expect(contentItems.anyOf).toBeUndefined()
    expect(contentItems.oneOf).toHaveLength(3)
    expect(contentItems.discriminator).toEqual({ propertyName: "type" })
    expect(contentItems.required).toEqual(["type"])
  })
})
