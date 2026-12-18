import type { IsomerComponent } from "~/types"
import { describe, expect, it } from "vitest"
import { generateSiteConfig } from "~/stories/helpers/generateSiteConfig"
import { getTableOfContents } from "~/utils/getTableOfContents"
import { getTransformedPageContent } from "~/utils/getTransformedPageContent"

describe("getTableOfContents", () => {
  const anchorPattern = /^#[a-f0-9]{32}$/

  it("preserves literal HTML and decodes entities in heading text", () => {
    // Arrange
    const site = generateSiteConfig()
    const content = getTransformedPageContent([
      {
        type: "prose",
        content: [
          {
            type: "heading",
            attrs: { level: 2 },
            content: [{ type: "text", text: "A & B <br> &amp;" }],
          },
        ],
      },
    ])

    // Act
    const result = getTableOfContents(site, content)

    // Assert
    expect(result[0]?.content).toBe("A & B <br> &")
  })

  it("generates toc entries from level-2 prose headings only", () => {
    // Arrange
    const site = generateSiteConfig()
    const transformedContent = getTransformedPageContent([
      {
        type: "prose",
        content: [
          {
            type: "heading",
            attrs: { level: 2 },
            content: [{ type: "text", text: "Overview" }],
          },
          {
            type: "heading",
            attrs: { level: 3 },
            content: [{ type: "text", text: "Hidden from toc" }],
          },
          {
            type: "heading",
            attrs: { level: 2 },
            content: [{ type: "text", text: "Details" }],
          },
        ],
      },
    ])

    // Act
    const toc = getTableOfContents(site, transformedContent)

    // Assert
    expect(toc).toHaveLength(2)
    expect(toc.map((t) => t.content)).toEqual(["Overview", "Details"])
    expect(toc.map((t) => t.anchorLink)).toEqual([
      expect.stringMatching(anchorPattern),
      expect.stringMatching(anchorPattern),
    ])
  })

  it("generates toc entries for supported structured blocks with titles", () => {
    // Arrange
    const site = generateSiteConfig()
    const content: IsomerComponent[] = [
      {
        type: "infocards",
        title: "Quick links",
        variant: "cardsWithoutImages",
        cards: [{ title: "Card" }],
      },
      {
        type: "infocols",
        title: "Info columns",
        infoBoxes: [{ title: "Column" }],
      },
      {
        type: "infopic",
        title: "Image with text",
        imageSrc: "/image.png",
        imageAlt: "Diagram showing process flow",
      },
      {
        type: "keystatistics",
        title: "Key stats",
        statistics: [{ label: "Metric", value: "100" }],
      },
      {
        type: "timeline",
        title: "Our history",
        entries: [{ date: "1984", description: "The board is formed." }],
      },
    ]
    const transformedContent = getTransformedPageContent(content)

    // Act
    const toc = getTableOfContents(site, transformedContent)

    // Assert
    expect(toc.map((t) => t.content)).toEqual([
      "Quick links",
      "Info columns",
      "Image with text",
      "Key stats",
      "Our history",
    ])
    expect(toc.map((t) => t.anchorLink)).toEqual([
      expect.stringMatching(anchorPattern),
      expect.stringMatching(anchorPattern),
      expect.stringMatching(anchorPattern),
      expect.stringMatching(anchorPattern),
      expect.stringMatching(anchorPattern),
    ])
  })

  it("strips hard breaks from level-2 heading toc entries", () => {
    // Arrange
    const site = generateSiteConfig()
    const transformedContent = getTransformedPageContent([
      {
        type: "prose",
        content: [
          {
            type: "heading",
            attrs: { level: 2 },
            content: [
              { type: "text", text: "Line one" },
              { type: "hardBreak" } as unknown as {
                type: "text"
                text: string
              },
              { type: "text", text: "Line two" },
            ],
          },
        ],
      },
    ])

    // Act
    const toc = getTableOfContents(site, transformedContent)

    // Assert
    expect(toc).toHaveLength(1)
    expect(toc[0]?.content).toBe("Line one Line two")
    expect(toc[0]?.content).not.toContain("<br")
  })

  it("skips empty level-2 headings (e.g. containing only a hard break)", () => {
    // Arrange
    const site = generateSiteConfig()
    const transformedContent = getTransformedPageContent([
      {
        type: "prose",
        content: [
          {
            type: "heading",
            attrs: { level: 2 },
            content: [
              { type: "hardBreak" } as unknown as {
                type: "text"
                text: string
              },
            ],
          },
          {
            type: "heading",
            attrs: { level: 2 },
            content: [{ type: "text", text: "Real heading" }],
          },
        ],
      },
    ])

    // Act
    const toc = getTableOfContents(site, transformedContent)

    // Assert
    expect(toc).toHaveLength(1)
    expect(toc.map((t) => t.content)).toEqual(["Real heading"])
    expect(toc[0]?.anchorLink).toEqual(expect.stringMatching(anchorPattern))
  })

  it("skips whitespace-only level-2 headings (spaces, tabs, non-breaking space)", () => {
    // Arrange
    const site = generateSiteConfig()
    const transformedContent = getTransformedPageContent([
      {
        type: "prose",
        content: [
          {
            type: "heading",
            attrs: { level: 2 },
            content: [{ type: "text", text: "   \t " }],
          },
          {
            type: "heading",
            attrs: { level: 2 },
            content: [{ type: "text", text: " " }],
          },
          {
            type: "heading",
            attrs: { level: 2 },
            content: [{ type: "text", text: "Real heading" }],
          },
        ],
      },
    ])

    // Act
    const toc = getTableOfContents(site, transformedContent)

    // Assert
    expect(toc).toHaveLength(1)
    expect(toc.map((t) => t.content)).toEqual(["Real heading"])
    expect(toc[0]?.anchorLink).toEqual(expect.stringMatching(anchorPattern))
  })

  it("preserves order of toc entries across prose and blocks", () => {
    // Arrange
    const content: IsomerComponent[] = [
      {
        type: "prose",
        content: [
          {
            type: "heading",
            attrs: { level: 2 },
            content: [{ type: "text", text: "Overview" }],
          },
          {
            type: "heading",
            attrs: { level: 3 },
            content: [{ type: "text", text: "Hidden from toc" }],
          },
        ],
      },
      {
        type: "infocards",
        title: "Quick links",
        variant: "cardsWithoutImages",
        cards: [{ title: "Card" }],
      },
    ]

    const site = generateSiteConfig()
    const transformedContent = getTransformedPageContent(content)

    // Act
    const toc = getTableOfContents(site, transformedContent)

    // Assert
    expect(toc.map((t) => t.content)).toEqual(["Overview", "Quick links"])
    expect(toc.map((t) => t.anchorLink)).toEqual([
      expect.stringMatching(anchorPattern),
      expect.stringMatching(anchorPattern),
    ])
  })
})
