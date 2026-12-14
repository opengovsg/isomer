import { describe, expect, it } from "vitest"
import {
  ResourceState,
  ResourceType,
  ScheduledAction,
} from "~prisma/generated/generatedEnums"

import {
  readPageOutputSchema,
  reorderBlobSchema,
  updatePageBlobSchema,
} from "../page"

describe("reorderBlobSchema", () => {
  it("preserves unknown keys on block objects", () => {
    // Arrange
    const blockWithExtraFields = {
      type: "prose",
      content: [{ type: "paragraph", content: [{ type: "text", text: "Hi" }] }],
    }

    // Act
    const result = reorderBlobSchema.parse({
      pageId: 1,
      siteId: 1,
      from: 0,
      to: 1,
      blocks: [blockWithExtraFields],
    })

    // Assert
    expect(result.blocks[0]).toEqual(blockWithExtraFields)
  })
})

describe("readPageOutputSchema", () => {
  it("parses Prisma enum fields via z.enum", () => {
    // Arrange
    const now = new Date()

    // Act
    const result = readPageOutputSchema.parse({
      id: "1",
      title: "Test page",
      permalink: "test-page",
      siteId: 1,
      parentId: null,
      publishedVersionId: null,
      draftBlobId: "draft-1",
      state: ResourceState.Published,
      type: ResourceType.Page,
      scheduledAt: null,
      scheduledBy: null,
      scheduledAction: ScheduledAction.Publish,
      lastPublishedAt: now,
      createdAt: now,
      updatedAt: now,
    })

    // Assert
    expect(result.type).toBe(ResourceType.Page)
    expect(result.state).toBe(ResourceState.Published)
    expect(result.scheduledAction).toBe(ScheduledAction.Publish)
  })
})

const noImageInfocardsPage = {
  version: "0.1.0",
  layout: "content",
  page: { title: "Page title", permalink: "page-title" },
  content: [
    {
      type: "infocards",
      title: "Cards",
      variant: "cardsWithoutImages",
      cards: [
        {
          title: "Card 1",
          description: "A description",
          url: "https://www.google.com",
          imageUrl: "/placeholder_no_image.png",
          imageAlt: "A photo of the office building",
          imageFit: "cover",
        },
      ],
    },
  ],
}

describe("updatePageBlobSchema", () => {
  it("does not strip leftover combinator fields on parse", () => {
    const parsed = updatePageBlobSchema.parse({
      pageId: 1,
      siteId: 1,
      content: JSON.stringify(noImageInfocardsPage),
    })

    const block = parsed.content.content[0]
    expect(block?.type).toBe("infocards")
    if (block?.type !== "infocards") {
      return
    }
    expect(block.cards[0]).toEqual({
      title: "Card 1",
      description: "A description",
      url: "https://www.google.com",
      imageUrl: "/placeholder_no_image.png",
      imageAlt: "A photo of the office building",
      imageFit: "cover",
    })
  })
})
