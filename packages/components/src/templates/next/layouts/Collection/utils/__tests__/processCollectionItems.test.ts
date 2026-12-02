import type { AllCardProps } from "~/interfaces"
import { describe, expect, it } from "vitest"
import { generateSiteConfig } from "~/stories/helpers/generateSiteConfig"

import { buildDateFilterStatusLabels } from "../buildDateFilterStatusLabels"
import { processCollectionItems } from "../processCollectionItems"

const site = generateSiteConfig({
  siteMap: {
    id: "root",
    title: "Isomer Next",
    summary: "",
    lastModified: "2024-01-01",
    permalink: "/",
    layout: "homepage",
  },
})

const createArticleItem = (
  overrides?: Partial<AllCardProps>,
): AllCardProps => ({
  variant: "article",
  id: "article-1",
  title: "Article 1",
  description: "Summary",
  lastModified: "2024-01-01",
  url: "/collection/article-1",
  site,
  ...overrides,
})

describe("processCollectionItems", () => {
  // Regression test: an earlier version of this function rebuilt the item
  // object via destructuring without including date-filter fields, silently
  // dropping them.
  it("carries dateTagged and dateFilterDisplayEntries through to the processed item", () => {
    // Arrange
    const dateTagged = [{ id: "event-date-filter", date: "2026-09-27" }]
    const dateFilterDisplayEntries = [
      {
        id: "event-date-filter",
        label: "Event Date",
        dateText: "27 Sep 2026",
        date: "2026-09-27",
        statusLabels: buildDateFilterStatusLabels(),
      },
    ]

    // Act
    const [result] = processCollectionItems([
      createArticleItem({ dateTagged, dateFilterDisplayEntries }),
    ])

    // Assert
    expect(result?.dateTagged).toEqual(dateTagged)
    expect(result?.dateFilterDisplayEntries).toEqual(dateFilterDisplayEntries)
  })

  it("leaves dateTagged and dateFilterDisplayEntries undefined when the item has none", () => {
    // Arrange / Act
    const [result] = processCollectionItems([createArticleItem()])

    // Assert
    expect(result?.dateTagged).toBeUndefined()
    expect(result?.dateFilterDisplayEntries).toBeUndefined()
  })

  it("does not duplicate title or image src, and omits empty optional keys", () => {
    // Arrange / Act
    const [result] = processCollectionItems([createArticleItem()])

    // Assert — keys present with undefined still land in the collection
    // island HTML (`"$undefined"` in the Next Flight payload).
    expect(result).toMatchObject({
      id: "article-1",
      title: "Article 1",
      description: "Summary",
      referenceLinkHref: "/collection/article-1",
    })
    expect(result).not.toHaveProperty("itemTitle")
    expect(result).not.toHaveProperty("imageSrc")
    expect(result).not.toHaveProperty("date")
    expect(result).not.toHaveProperty("formattedDate")
    expect(result).not.toHaveProperty("plaintextTags")
    expect(result).not.toHaveProperty("image")
    expect(result).not.toHaveProperty("isContainNeeded")
    expect(result).not.toHaveProperty("tags")
    expect(result).not.toHaveProperty("pillTags")
    expect(result).not.toHaveProperty("dateTagged")
    expect(result).not.toHaveProperty("dateFilterDisplayEntries")
  })

  it("sets isContainNeeded only when the thumbnail needs contain-fit", () => {
    // Arrange / Act
    const [contained] = processCollectionItems([
      createArticleItem({
        image: { src: "/logo.svg", alt: "Logo" },
        isContainNeeded: true,
      }),
    ])
    const [cover] = processCollectionItems([
      createArticleItem({
        image: { src: "/photo.jpg", alt: "Photo" },
        isContainNeeded: false,
      }),
    ])

    // Assert
    expect(contained).toMatchObject({
      image: { src: "/logo.svg", alt: "Logo" },
      isContainNeeded: true,
    })
    expect(contained).not.toHaveProperty("imageSrc")
    expect(cover).toMatchObject({
      image: { src: "/photo.jpg", alt: "Photo" },
    })
    expect(cover).not.toHaveProperty("isContainNeeded")
  })
})
