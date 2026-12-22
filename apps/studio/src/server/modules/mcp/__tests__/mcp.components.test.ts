import { schema } from "@opengovsg/isomer-components"
import { chunk } from "lodash-es"
import { ajv } from "~/utils/ajv"

import {
  EDITABLE_LAYOUTS,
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
  it.each(EDITABLE_LAYOUTS)(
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
  })

  // get_component_schema takes up to 10 types per call.
  it.each(EDITABLE_LAYOUTS)(
    "keeps every 10-block %s response under 100 KB",
    (layout) => {
      // Arrange
      const types = getAllowedComponentTypes(layout)

      // Act
      const sizes = chunk(types, 10).map(
        (batch) => JSON.stringify(getComponentSchemas(batch, layout)).length,
      )

      // Assert
      expect(Math.max(...sizes)).toBeLessThan(100_000)
    },
  )
})
