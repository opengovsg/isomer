import { describe, expect, it } from "vitest"

import { getTailwindVariantLayout } from "../getTailwindVariantLayout"

describe("getTailwindVariantLayout", () => {
  it.each(["homepage", "notfound"] as const)(
    "uses the homepage variant for %s",
    (layout) => {
      // Arrange / Act
      const variant = getTailwindVariantLayout(layout)

      // Assert
      expect(variant).toBe("homepage")
    },
  )

  it.each(["content", "article", "search"] as const)(
    "uses the default variant for %s",
    (layout) => {
      // Arrange / Act
      const variant = getTailwindVariantLayout(layout)

      // Assert
      expect(variant).toBe("default")
    },
  )
})
