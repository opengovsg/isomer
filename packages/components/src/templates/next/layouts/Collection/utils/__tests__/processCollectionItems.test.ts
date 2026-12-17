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
})
