import { schema } from "@opengovsg/isomer-components"
import { NEW_PAGE_LAYOUT_VALUES } from "~/schemas/page"
import { ajv } from "~/utils/ajv"

import {
  getAllowedComponentTypes,
  getComponentSchemas,
  listComponents,
} from "../mcp.components"

const isValidPage = ajv.compile(schema)

const collectRefs = (node: unknown, refs: string[] = []) => {
  if (typeof node === "object" && node !== null) {
    if ("$ref" in node && typeof node.$ref === "string") {
      refs.push(node.$ref)
    }
    Object.values(node).forEach((child) => collectRefs(child, refs))
  }
  return refs
}

describe("mcp.components", () => {
  // Agents copy these examples, so each must save as-is.
  it.each(NEW_PAGE_LAYOUT_VALUES)(
    "gives a valid example for every %s block",
    (layout) => {
      // Arrange
      const { pageExample } = listComponents(layout)
      const types = getAllowedComponentTypes(layout)

      // Act
      const { components } = getComponentSchemas(types, layout)

      // Assert
      for (const { type, example } of components) {
        const page = { ...pageExample, content: [example] }
        expect(
          isValidPage(page),
          `${type}: ${ajv.errorsText(isValidPage.errors)}`,
        ).toBe(true)
      }
    },
  )

  it("returns every definition a schema references, and nothing else", () => {
    // Act
    const { components, definitions } = getComponentSchemas(
      ["prose", "callout", "button"],
      "content",
    )

    // Assert
    const refs = new Set(collectRefs([components, definitions]))
    expect(new Set(Object.keys(definitions))).toEqual(refs)
    expect(JSON.stringify({ components, definitions }).length).toBeLessThan(
      100_000,
    )
  })
})
