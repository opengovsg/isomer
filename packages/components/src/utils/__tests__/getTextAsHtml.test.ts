import type { IsomerSiteProps } from "~/types"
import { describe, expect, it } from "vitest"

import { getTextAsHtml } from "../getTextAsHtml"

const site = {
  siteMapArray: [],
  assetsBaseUrl: "",
} as unknown as IsomerSiteProps

describe("getTextAsHtml", () => {
  it("renders the text of a mark it has no tag for, such as old inline code", () => {
    // Arrange
    const content = [
      {
        type: "text",
        text: "npm install",
        marks: [{ type: "code" }, { type: "bold" }],
      },
    ] as unknown as Parameters<typeof getTextAsHtml>[0]["content"]

    // Act
    const html = getTextAsHtml({ site, content })

    // Assert
    expect(html).toBe("<b>npm install</b>")
  })
})
