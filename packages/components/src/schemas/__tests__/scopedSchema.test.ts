import { describe, expect, it } from "vitest"

import { getScopedSchema } from "../scopedSchema"

describe("getScopedSchema", () => {
  describe("database layout", () => {
    it("should return schema for page.contentPageHeader", () => {
      // Arrange / Act
      const schema = getScopedSchema({
        layout: "database",
        scope: "page.contentPageHeader",
      })

      // Assert
      expect(schema).toBeDefined()
      expect(schema.type).toBe("object")
      expect(schema.properties).toBeDefined()
    })

    it("should return schema for page.database", () => {
      // Arrange / Act
      const schema = getScopedSchema({
        layout: "database",
        scope: "page.database",
      })

      // Assert
      expect(schema).toBeDefined()
      // Check for TypeBox schema structure (type property or allOf for Intersect schemas)
      expect(schema.type || schema.allOf).toBeDefined()
      // For Intersect schemas, properties are in allOf array
      expect(schema.allOf || schema.properties).toBeDefined()
    })

    it("should return schema for page", () => {
      // Arrange / Act
      const schema = getScopedSchema({
        layout: "database",
        scope: "page",
      })

      // Assert
      expect(schema).toBeDefined()
      expect(schema.type).toBe("object")
      expect(schema.properties).toBeDefined()
      expect(schema.properties.contentPageHeader).toBeDefined()
      expect(schema.properties.database).toBeDefined()
    })
  })

  describe("content layout", () => {
    it("should return schema for page", () => {
      // Arrange / Act
      const schema = getScopedSchema({
        layout: "content",
        scope: "page",
      })

      // Assert
      expect(schema).toBeDefined()
      expect(schema.type).toBe("object")
      expect(schema.properties).toBeDefined()
    })

    it("should return schema for page.contentPageHeader", () => {
      // Arrange / Act
      const schema = getScopedSchema({
        layout: "content",
        scope: "page.contentPageHeader",
      })

      // Assert
      expect(schema).toBeDefined()
      expect(schema.type).toBe("object")
      expect(schema.properties).toBeDefined()
    })
  })

  describe("article layout", () => {
    it("should return schema for page", () => {
      // Arrange / Act
      const schema = getScopedSchema({
        layout: "article",
        scope: "page",
      })

      // Assert
      expect(schema).toBeDefined()
      expect(schema.type).toBe("object")
      expect(schema.properties).toBeDefined()
    })
  })

  describe("homepage layout", () => {
    it("should return schema for page", () => {
      // Arrange / Act
      const schema = getScopedSchema({
        layout: "homepage",
        scope: "page",
      })

      // Assert
      expect(schema).toBeDefined()
      expect(schema.type).toBe("object")
      expect(schema.properties).toBeDefined()
    })
  })

  describe("index layout", () => {
    it("should return schema for page", () => {
      // Arrange / Act
      const schema = getScopedSchema({
        layout: "index",
        scope: "page",
      })

      // Assert
      expect(schema).toBeDefined()
      expect(schema.type).toBe("object")
      expect(schema.properties).toBeDefined()
    })
  })

  describe("collection layout", () => {
    it("should return schema for page", () => {
      // Arrange / Act
      const schema = getScopedSchema({
        layout: "collection",
        scope: "page",
      })

      // Assert
      expect(schema).toBeDefined()
      expect(schema).toHaveProperty("type")
      // For Intersect schemas, properties are in allOf array
      expect(schema.allOf || schema.properties).toBeDefined()
    })
  })

  describe("link layout", () => {
    it("should return schema for page", () => {
      // Arrange / Act
      const schema = getScopedSchema({
        layout: "link",
        scope: "page",
      })

      // Assert
      expect(schema).toBeDefined()
      expect(schema.type).toBe("object")
      expect(schema.properties).toBeDefined()
    })
  })

  describe("exclude functionality", () => {
    it("should exclude specified fields from database page schema", () => {
      // Arrange / Act
      const schema = getScopedSchema({
        layout: "database",
        scope: "page",
        exclude: ["contentPageHeader"],
      })

      // Assert
      expect(schema).toBeDefined()
      expect(schema.type).toBe("object")
      expect(schema.properties).toBeDefined()
      expect(schema.properties.contentPageHeader).toBeUndefined()
      expect(schema.properties.database).toBeDefined()
    })

    it("should exclude multiple fields from database page schema", () => {
      // Arrange / Act
      const schema = getScopedSchema({
        layout: "database",
        scope: "page",
        exclude: ["contentPageHeader", "database"],
      })

      // Assert
      expect(schema).toBeDefined()
      expect(schema.type).toBe("object")
      expect(schema.properties).toBeDefined()
      expect(schema.properties.contentPageHeader).toBeUndefined()
      expect(schema.properties.database).toBeUndefined()
    })

    it("should work with content layout and exclude fields", () => {
      // Arrange / Act
      const schema = getScopedSchema({
        layout: "content",
        scope: "page",
        exclude: ["contentPageHeader"],
      })

      // Assert
      expect(schema).toBeDefined()
      expect(schema.type).toBe("object")
      expect(schema.properties).toBeDefined()
      expect(schema.properties.contentPageHeader).toBeUndefined()
    })

    it("should work with nested scope and exclude fields", () => {
      // Arrange / Act
      const schema = getScopedSchema({
        layout: "database",
        scope: "page.database",
        exclude: ["title"],
      })

      // Assert
      expect(schema).toBeDefined()
      // For Intersect schemas, properties are in allOf array
      expect(schema.allOf || schema.properties).toBeDefined()
    })

    it("should exclude fields from allOf sub-schemas in collection layout", () => {
      // Arrange / Act
      const schema = getScopedSchema({
        layout: "collection",
        scope: "page",
        exclude: ["subtitle"],
      })

      // Assert
      expect(schema).toBeDefined()
      expect(schema.allOf).toBeDefined()

      // "subtitle" should not appear in any allOf sub-schema
      for (const subSchema of schema.allOf) {
        if (subSchema.properties) {
          expect(subSchema.properties.subtitle).toBeUndefined()
        }
      }
    })

    it("should exclude multiple fields across different allOf sub-schemas in collection layout", () => {
      // Arrange / Act
      const schema = getScopedSchema({
        layout: "collection",
        scope: "page",
        exclude: ["subtitle", "variant", "image"],
      })

      // Assert
      expect(schema).toBeDefined()
      expect(schema.allOf).toBeDefined()

      for (const subSchema of schema.allOf) {
        if (subSchema.properties) {
          expect(subSchema.properties.subtitle).toBeUndefined()
          expect(subSchema.properties.variant).toBeUndefined()
          expect(subSchema.properties.image).toBeUndefined()
        }
      }
    })

    it("should preserve non-excluded fields in allOf sub-schemas", () => {
      // Arrange / Act
      const schema = getScopedSchema({
        layout: "collection",
        scope: "page",
        exclude: ["subtitle"],
      })

      // Assert
      expect(schema).toBeDefined()
      expect(schema.allOf).toBeDefined()

      // Other fields like "variant" should still exist
      // Arrange / Act
      const allProperties = schema.allOf.flatMap((s: Record<string, unknown>) =>
        s.properties ? Object.keys(s.properties) : [],
      )

      // Assert
      expect(allProperties).toContain("variant")
      expect(allProperties).not.toContain("subtitle")
    })

    it("should remove excluded fields from required array in allOf sub-schemas", () => {
      // Arrange / Act
      const schema = getScopedSchema({
        layout: "collection",
        scope: "page",
        exclude: ["subtitle"],
      })

      // Assert
      expect(schema).toBeDefined()
      expect(schema.allOf).toBeDefined()

      // "subtitle" should not appear in any required array
      for (const subSchema of schema.allOf) {
        if (Array.isArray(subSchema.required)) {
          expect(subSchema.required).not.toContain("subtitle")
        }
      }
    })

    it("should remove excluded fields from required array in non-allOf schemas", () => {
      // Arrange / Act
      const schema = getScopedSchema({
        layout: "database",
        scope: "page",
        exclude: ["contentPageHeader"],
      })

      // Assert
      expect(schema).toBeDefined()
      if (Array.isArray(schema.required)) {
        expect(schema.required).not.toContain("contentPageHeader")
      }
    })

    it("should return original schema when exclude is empty array", () => {
      // Arrange
      const originalSchema = getScopedSchema({
        layout: "database",
        scope: "page",
      })

      // Act
      const schemaWithEmptyExclude = getScopedSchema({
        layout: "database",
        scope: "page",
        exclude: [],
      })

      // Assert
      expect(schemaWithEmptyExclude).toEqual(originalSchema)
    })
  })

  describe("include functionality", () => {
    it("should keep only specified fields in collection layout (allOf)", () => {
      // Arrange / Act
      const schema = getScopedSchema({
        layout: "collection",
        scope: "page",
        include: ["subtitle"],
      })

      // Assert
      expect(schema).toBeDefined()
      expect(schema.allOf).toBeDefined()

      // Arrange / Act
      const allProperties = schema.allOf.flatMap((s: Record<string, unknown>) =>
        s.properties ? Object.keys(s.properties) : [],
      )

      // Assert
      expect(allProperties).toEqual(["subtitle"])
    })

    it("should keep multiple specified fields across allOf sub-schemas", () => {
      // Arrange / Act
      const schema = getScopedSchema({
        layout: "collection",
        scope: "page",
        include: ["subtitle", "variant"],
      })

      // Assert
      expect(schema).toBeDefined()
      expect(schema.allOf).toBeDefined()

      // Arrange / Act
      const allProperties = schema.allOf.flatMap((s: Record<string, unknown>) =>
        s.properties ? Object.keys(s.properties) : [],
      )

      // Assert
      expect(allProperties).toContain("subtitle")
      expect(allProperties).toContain("variant")
      expect(allProperties).not.toContain("sortOrder")
      expect(allProperties).not.toContain("image")
    })

    it("should keep only specified fields in flat (non-allOf) schemas", () => {
      // Arrange / Act
      const schema = getScopedSchema({
        layout: "database",
        scope: "page",
        include: ["database"],
      })

      // Assert
      expect(schema).toBeDefined()
      expect(schema.properties).toBeDefined()
      expect(schema.properties.database).toBeDefined()
      expect(schema.properties.contentPageHeader).toBeUndefined()
    })

    it("should filter required array to only included fields", () => {
      // Arrange / Act
      const schema = getScopedSchema({
        layout: "collection",
        scope: "page",
        include: ["subtitle"],
      })

      // Assert
      expect(schema).toBeDefined()
      for (const subSchema of schema.allOf) {
        if (Array.isArray(subSchema.required)) {
          for (const field of subSchema.required) {
            expect(field).toBe("subtitle")
          }
        }
      }
    })

    it("should throw when both include and exclude are provided", () => {
      // Arrange / Act / Assert
      expect(() =>
        getScopedSchema({
          layout: "collection",
          scope: "page",
          include: ["subtitle"],
          exclude: ["variant"],
        }),
      ).toThrow("mutually exclusive")
    })

    it("should return original schema when include is empty array", () => {
      // Arrange
      const originalSchema = getScopedSchema({
        layout: "database",
        scope: "page",
      })

      // Act
      const schemaWithEmptyInclude = getScopedSchema({
        layout: "database",
        scope: "page",
        include: [],
      })

      // Assert
      expect(schemaWithEmptyInclude).toEqual(originalSchema)
    })
  })
})
