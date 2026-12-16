import type { JsonSchema7 } from "@jsonforms/core"
import { describe, expect, it } from "vitest"

import { getSchemaWithConditionalRequired } from "../renderers/controls/JsonFormsShowWhenSetControl"

const schema: JsonSchema7 = {
  type: "object",
  properties: {
    date: { type: "string" },
    imageSrc: { type: "string" },
    imageAlt: { type: "string" },
  },
  required: ["date"],
  if: {
    properties: { imageSrc: { type: "string", minLength: 1 } },
    required: ["imageSrc"],
  },
  then: { required: ["imageAlt"] },
}

describe("getSchemaWithConditionalRequired", () => {
  it("adds the field to required while the condition holds", () => {
    // Arrange
    const data = { date: "1984", imageSrc: "/a.png" }

    // Act
    const result = getSchemaWithConditionalRequired(schema, data, "imageAlt")

    // Assert
    expect(result.required).toEqual(["date", "imageAlt"])
  })

  it("leaves the schema alone when the condition does not hold", () => {
    // Arrange
    const data = { date: "1984" }

    // Act
    const result = getSchemaWithConditionalRequired(schema, data, "imageAlt")

    // Assert
    expect(result).toBe(schema)
  })

  it("leaves the schema alone for a field the rule does not name", () => {
    // Arrange
    const data = { date: "1984", imageSrc: "/a.png" }

    // Act
    const result = getSchemaWithConditionalRequired(schema, data, "imageSrc")

    // Assert
    expect(result).toBe(schema)
  })

  it("leaves the schema alone when there is no if/then rule", () => {
    // Arrange
    const plain: JsonSchema7 = { type: "object", required: ["date"] }

    // Act
    const result = getSchemaWithConditionalRequired(plain, {}, "imageAlt")

    // Assert
    expect(result).toBe(plain)
  })
})
