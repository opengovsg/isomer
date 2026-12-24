import type {
  IsomerComponent,
  IsomerSiteProps,
} from "@opengovsg/isomer-components"
import { getTableOfContents } from "@opengovsg/isomer-components"
import { describe, expect, it, vi } from "vitest"

import {
  getHasTableOfContents,
  getTableOfContentsEntries,
} from "../tableOfContents"

const prose = (...headings: string[]): IsomerComponent => ({
  type: "prose",
  content: headings.map((text) => ({
    type: "heading",
    attrs: { level: 2, id: text },
    content: [{ type: "text", text }],
  })),
})

describe("getHasTableOfContents", () => {
  it("is true for a Content page with 2 section headings", () => {
    // Arrange
    const content = [prose("Who can apply", "How to apply")]

    // Act
    const result = getHasTableOfContents("content", content)

    // Assert
    expect(result).toBe(true)
  })

  it("counts block titles as entries, as the layout does", () => {
    // Arrange
    const content: IsomerComponent[] = [
      prose("Who can apply"),
      {
        type: "infocards",
        title: "Our services",
        cards: [],
        variant: "cardsWithoutImages",
      } as unknown as IsomerComponent,
    ]

    // Act
    const result = getHasTableOfContents("index", content)

    // Assert
    expect(result).toBe(true)
  })

  it("is false with only 1 entry", () => {
    // Arrange
    const content = [prose("Only one heading")]

    // Act
    const result = getHasTableOfContents("database", content)

    // Assert
    expect(result).toBe(false)
  })

  it("is false for layouts without a table of contents", () => {
    // Arrange
    const content = [prose("First heading", "Second heading")]

    // Act
    const result = getHasTableOfContents("article", content)

    // Assert
    expect(result).toBe(false)
  })

  it("ignores empty headings", () => {
    // Arrange
    const content = [prose("Real heading", "   ")]

    // Act
    const result = getHasTableOfContents("content", content)

    // Assert
    expect(result).toBe(false)
  })
})

describe("getTableOfContentsEntries", () => {
  it("matches the entries the live site shows", () => {
    // Arrange
    const content = [
      {
        type: "prose",
        content: [
          {
            type: "heading",
            attrs: { level: 2, id: "a" },
            content: [
              { type: "text", text: "Who  can " },
              { type: "text", text: "apply", marks: [{ type: "bold" }] },
              { type: "hardBreak" },
              {
                type: "text",
                text: "& how",
                marks: [{ type: "link", attrs: { href: "/how" } }],
              },
            ],
          },
          {
            type: "heading",
            attrs: { level: 3, id: "b" },
            content: [{ type: "text", text: "Not an entry" }],
          },
          {
            type: "heading",
            attrs: { level: 2, id: "c" },
            content: [{ type: "text", text: "&nbsp;" }],
          },
          { type: "heading", attrs: { level: 2, id: "d" } },
          {
            type: "heading",
            attrs: { level: 2, id: "e" },
            content: [{ type: "text", text: "Fees&nbsp;<2026>" }],
          },
        ],
      },
      { type: "infocards", title: "Cards" },
      { type: "infocols", title: "Columns" },
      { type: "infopic", title: "Picture" },
      { type: "keystatistics", title: "Statistics" },
      { type: "steps", title: "Steps" },
      { type: "infocards", title: "" },
      { type: "callout", content: { type: "prose", content: [] } },
    ] as unknown as IsomerComponent[]
    const site = { siteMapArray: [] } as unknown as IsomerSiteProps

    // Act
    const result = getTableOfContentsEntries(content)

    // Assert
    expect(result).toEqual([
      "Who can apply & how",
      "Fees <2026>",
      "Cards",
      "Columns",
      "Picture",
      "Statistics",
      "Steps",
    ])
    expect(result).toEqual(
      getTableOfContents(site, content).map((entry) => entry.content),
    )
  })

  it("loads without the components package, which crashes the API on Vercel", async () => {
    // Arrange
    vi.resetModules()
    vi.doMock("@opengovsg/isomer-components", () => {
      throw new Error("The components package was loaded")
    })

    // Act
    const result = import("../tableOfContents")

    // Assert
    await expect(result).resolves.toBeDefined()
    vi.doUnmock("@opengovsg/isomer-components")
  })
})
