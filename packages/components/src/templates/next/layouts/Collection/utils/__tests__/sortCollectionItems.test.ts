import type { AllCardProps } from "~/interfaces"
import { describe, expect, it } from "vitest"

import { sortCollectionItems } from "../sortCollectionItems"

describe("sortCollectionItems", () => {
  let itemCounter = 0

  const createItem = (overrides?: Partial<AllCardProps>): AllCardProps => {
    itemCounter++
    return {
      id: `test-${itemCounter}`,
      title: "Collection Item",
      date: new Date(),
      lastModified: "2024-12-01T12:00:00Z",
      variant: "article",
      url: "/test-item",
      description: "",
      plaintextTags: [{ category: "Category", selected: ["Category"] }],
      site: {
        siteMap: {
          id: "root",
          title: "Test Site",
          summary: "",
          lastModified: "2024-01-01",
          permalink: "/",
          layout: "homepage",
        },
        siteName: "Test Site",
        theme: "isomer-next",
        url: "https://www.isomer.gov.sg",
        logoUrl: "",
        search: {
          type: "localSearch",
          searchUrl: "/search",
        },
        navbar: { items: [] },
        footerItems: {
          siteNavItems: [],
          privacyStatementLink: "/privacy",
          termsOfUseLink: "/terms",
        },
        lastUpdated: "2024-01-01",
      },
      ...overrides,
    } as AllCardProps
  }

  describe("sortBy is date", () => {
    it("should sort items by the published date (newest first by default)", () => {
      // Arrange
      const items = [
        createItem({ title: "Oldest", date: new Date("2023-01-01") }),
        createItem({ title: "Newest", date: new Date("2023-12-31") }),
        createItem({ title: "Middle", date: new Date("2023-06-15") }),
      ]

      // Act
      const sorted = sortCollectionItems({ items })
      const sortedTwo = sortCollectionItems({
        items,
        sortOrder: "date-desc",
      })

      // Assert
      const expectedTitles = ["Newest", "Middle", "Oldest"]
      expect(sorted.map((item) => item.title)).toEqual(expectedTitles)
      expect(sortedTwo.map((item) => item.title)).toEqual(expectedTitles)
    })

    it("should sort items by the published date (oldest first), if sort direction is specified as ascending", () => {
      // Arrange
      const items = [
        createItem({ title: "Oldest", date: new Date("2023-01-01") }),
        createItem({ title: "Newest", date: new Date("2023-12-31") }),
        createItem({ title: "Middle", date: new Date("2023-06-15") }),
      ]

      // Act
      const sorted = sortCollectionItems({
        items,
        sortBy: "date",
        sortDirection: "asc",
      })
      const sortedTwo = sortCollectionItems({
        items,
        sortOrder: "date-asc",
      })

      // Assert
      const expectedTitles = ["Oldest", "Middle", "Newest"]
      expect(sorted.map((item) => item.title)).toEqual(expectedTitles)
      expect(sortedTwo.map((item) => item.title)).toEqual(expectedTitles)
    })

    it("should sort by last modified date when dates are equal", () => {
      // Arrange
      const sameDate = new Date("2023-01-01")
      const items = [
        createItem({
          title: "Charlie",
          date: sameDate,
          lastModified: "2025-01-01T12:00:00Z",
        }),
        createItem({
          title: "Alice",
          date: sameDate,
          lastModified: "2025-03-01T12:00:00Z",
        }),
        createItem({
          title: "Bob",
          date: sameDate,
          lastModified: "2025-02-01T12:00:00Z",
        }),
      ]

      // Act
      const sorted = sortCollectionItems({ items })
      const sortedTwo = sortCollectionItems({
        items,
        sortOrder: "date-desc",
      })

      // Assert
      const expectedTitles = ["Alice", "Bob", "Charlie"]
      expect(sorted.map((item) => item.title)).toEqual(expectedTitles)
      expect(sortedTwo.map((item) => item.title)).toEqual(expectedTitles)
    })

    it("should sort by title when dates and the last modified dates are equal", () => {
      // Arrange
      const sameDate = new Date("2023-01-01")
      const sameLastUpdated = "2025-01-01T12:00:00Z"
      const items = [
        createItem({
          title: "Charlie",
          date: sameDate,
          lastModified: sameLastUpdated,
        }),
        createItem({
          title: "Alice",
          date: sameDate,
          lastModified: sameLastUpdated,
        }),
        createItem({
          title: "Bob",
          date: sameDate,
          lastModified: sameLastUpdated,
        }),
      ]

      // Act
      const sorted = sortCollectionItems({
        items,
        sortBy: "title",
        sortDirection: "asc",
      })
      const sortedTwo = sortCollectionItems({
        items,
        sortOrder: "title-asc",
      })

      // Assert
      const expectedTitles = ["Alice", "Bob", "Charlie"]
      expect(sorted.map((item) => item.title)).toEqual(expectedTitles)
      expect(sortedTwo.map((item) => item.title)).toEqual(expectedTitles)
    })

    it("should sort by title when dates are equal and take into account numbers in the title", () => {
      // Arrange
      const sameDate = new Date("2023-01-01")
      const items = [
        createItem({ title: "2 ogpeople", date: sameDate }),
        createItem({ title: "1 ogpeople", date: sameDate }),
        createItem({ title: "10 ogpeople", date: sameDate }),
      ]

      // Act
      const sorted = sortCollectionItems({
        items,
        sortBy: "title",
        sortDirection: "desc",
      })
      const sortedTwo = sortCollectionItems({
        items,
        sortOrder: "title-desc",
      })

      // Assert
      const expectedTitles = ["10 ogpeople", "2 ogpeople", "1 ogpeople"]
      expect(sorted.map((item) => item.title)).toEqual(expectedTitles)
      expect(sortedTwo.map((item) => item.title)).toEqual(expectedTitles)
    })

    it("should sort by title if articles do not have a published date", () => {
      // Arrange
      const items = [
        createItem({ title: "Charlie", date: undefined }),
        createItem({ title: "Alice", date: undefined }),
        createItem({ title: "Bob", date: undefined }),
      ]

      // Act
      const sorted = sortCollectionItems({
        items,
        sortBy: "title",
        sortDirection: "asc",
      })
      const sortedTwo = sortCollectionItems({
        items,
        sortOrder: "title-asc",
      })

      // Assert
      const expectedTitles = ["Alice", "Bob", "Charlie"]
      expect(sorted.map((item) => item.title)).toEqual(expectedTitles)
      expect(sortedTwo.map((item) => item.title)).toEqual(expectedTitles)
    })

    it("should sort by last modified date if articles do not have a published date and titles are the same", () => {
      // Arrange
      const items = [
        createItem({
          title: "Same Title",
          date: undefined,
          lastModified: "2025-01-01T12:00:00Z",
        }),
        createItem({
          title: "Same Title",
          date: undefined,
          lastModified: "2025-03-01T12:00:00Z",
        }),
        createItem({
          title: "Same Title",
          date: undefined,
          lastModified: "2025-02-01T12:00:00Z",
        }),
      ]

      // Act
      const sorted = sortCollectionItems({ items })
      const sortedTwo = sortCollectionItems({
        items,
        sortOrder: "date-desc",
      })

      // Assert
      const expectedLastModified = [
        "2025-03-01T12:00:00Z",
        "2025-02-01T12:00:00Z",
        "2025-01-01T12:00:00Z",
      ]
      expect(sorted.map((item) => item.lastModified)).toEqual(
        expectedLastModified,
      )
      expect(sortedTwo.map((item) => item.lastModified)).toEqual(
        expectedLastModified,
      )
    })

    it("should sort items with published dates before items without published dates, sorted alphabetically by title", () => {
      // Arrange
      const items = [
        createItem({ title: "No Date", date: undefined }),
        createItem({ title: "Newest", date: new Date("2023-12-31") }),
        createItem({ title: "Also No Date", date: undefined }),
        createItem({ title: "Oldest", date: new Date("2023-01-01") }),
      ]

      // Act
      const sorted = sortCollectionItems({ items, sortBy: "date" })
      const sortedTwo = sortCollectionItems({
        items,
        sortOrder: "date-desc",
      })

      // Assert
      const expectedTitles = ["Newest", "Oldest", "Also No Date", "No Date"]
      expect(sorted.map((item) => item.title)).toEqual(expectedTitles)
      expect(sortedTwo.map((item) => item.title)).toEqual(expectedTitles)
    })
  })

  describe("sortBy is title", () => {
    it("should sort items by title (alphabetically) by default", () => {
      // Arrange
      const items = [
        createItem({ title: "Charlie" }),
        createItem({ title: "Alice" }),
        createItem({ title: "Bob" }),
      ]

      // Act
      const sorted = sortCollectionItems({
        items,
        sortBy: "title",
      })
      const sortedTwo = sortCollectionItems({
        items,
        sortOrder: "title-asc",
      })

      // Assert
      const expectedTitles = ["Alice", "Bob", "Charlie"]
      expect(sorted.map((item) => item.title)).toEqual(expectedTitles)
      expect(sortedTwo.map((item) => item.title)).toEqual(expectedTitles)
    })

    it("should sort items by title (reverse alphabetically) when sort direction is descending", () => {
      // Arrange
      const items = [
        createItem({ title: "Charlie" }),
        createItem({ title: "Alice" }),
        createItem({ title: "Bob" }),
      ]

      // Act
      const sorted = sortCollectionItems({
        items,
        sortBy: "title",
        sortDirection: "desc",
      })
      const sortedTwo = sortCollectionItems({
        items,
        sortOrder: "title-desc",
      })

      // Assert
      const expectedTitles = ["Charlie", "Bob", "Alice"]
      expect(sorted.map((item) => item.title)).toEqual(expectedTitles)
      expect(sortedTwo.map((item) => item.title)).toEqual(expectedTitles)
    })

    it("should sort items by published date (oldest first) when titles are the same", () => {
      // Arrange
      const items = [
        createItem({ title: "Same Title", date: new Date("2023-01-01") }),
        createItem({ title: "Same Title", date: new Date("2023-12-31") }),
        createItem({ title: "Same Title", date: new Date("2023-06-15") }),
      ]

      // Act
      const sorted = sortCollectionItems({
        items,
        sortBy: "title",
      })
      const sortedTwo = sortCollectionItems({
        items,
        sortOrder: "title-asc",
      })

      // Assert
      const expectedDates = [
        new Date("2023-01-01"),
        new Date("2023-06-15"),
        new Date("2023-12-31"),
      ]
      expect(sorted.map((item) => item.date)).toEqual(expectedDates)
      expect(sortedTwo.map((item) => item.date)).toEqual(expectedDates)
    })

    it("should sort items by published date (oldest first) when titles are the same and sort direction is ascending", () => {
      // Arrange
      const items = [
        createItem({ title: "Same Title", date: new Date("2023-01-01") }),
        createItem({ title: "Same Title", date: new Date("2023-12-31") }),
        createItem({ title: "Same Title", date: new Date("2023-06-15") }),
      ]

      // Act
      const sorted = sortCollectionItems({
        items,
        sortBy: "title",
        sortDirection: "asc",
      })
      const sortedTwo = sortCollectionItems({
        items,
        sortOrder: "title-asc",
      })

      // Assert
      const expectedDates = [
        new Date("2023-01-01"),
        new Date("2023-06-15"),
        new Date("2023-12-31"),
      ]
      expect(sorted.map((item) => item.date)).toEqual(expectedDates)
      expect(sortedTwo.map((item) => item.date)).toEqual(expectedDates)
    })

    it("should sort items by title and take into account numbers in the title", () => {
      // Arrange
      const items = [
        createItem({ title: "2 ogpeople" }),
        createItem({ title: "1 ogpeople" }),
        createItem({ title: "10 ogpeople" }),
      ]

      // Act
      const sorted = sortCollectionItems({
        items,
        sortBy: "title",
        sortDirection: "asc",
      })
      const sortedTwo = sortCollectionItems({
        items,
        sortOrder: "title-asc",
      })

      // Assert
      const expectedTitles = ["1 ogpeople", "2 ogpeople", "10 ogpeople"]
      expect(sorted.map((item) => item.title)).toEqual(expectedTitles)
      expect(sortedTwo.map((item) => item.title)).toEqual(expectedTitles)
    })

    it("should sort items by last modified in ascending order if the titles are the same and they do not have published dates", () => {
      // Arrange
      const items = [
        createItem({
          title: "Same Title",
          date: undefined,
          lastModified: "2025-01-01T12:00:00Z",
        }),
        createItem({
          title: "Same Title",
          date: undefined,
          lastModified: "2025-03-01T12:00:00Z",
        }),
        createItem({
          title: "Same Title",
          date: undefined,
          lastModified: "2025-02-01T12:00:00Z",
        }),
      ]

      // Act
      const sorted = sortCollectionItems({
        items,
        sortBy: "title",
        sortDirection: "asc",
      })
      const sortedTwo = sortCollectionItems({
        items,
        sortOrder: "title-asc",
      })

      // Assert
      const expectedLastModified = [
        "2025-01-01T12:00:00Z",
        "2025-02-01T12:00:00Z",
        "2025-03-01T12:00:00Z",
      ]
      expect(sorted.map((item) => item.lastModified)).toEqual(
        expectedLastModified,
      )
      expect(sortedTwo.map((item) => item.lastModified)).toEqual(
        expectedLastModified,
      )
    })

    it("should sort items with published dates before items without published dates when they all have the same title", () => {
      // Arrange
      const items = [
        createItem({ title: "Same title", date: undefined }),
        createItem({ title: "Same title", date: new Date("2023-12-31") }),
        createItem({ title: "Same title", date: undefined }),
        createItem({ title: "Same title", date: new Date("2023-01-01") }),
      ]

      // Act
      const sorted = sortCollectionItems({ items, sortBy: "title" })
      const sortedTwo = sortCollectionItems({
        items,
        sortOrder: "title-asc",
      })

      // Assert
      const expectedDates = [
        new Date("2023-01-01"),
        new Date("2023-12-31"),
        undefined,
        undefined,
      ]
      expect(sorted.map((item) => item.date)).toEqual(expectedDates)
      expect(sortedTwo.map((item) => item.date)).toEqual(expectedDates)
    })
  })

  describe("sortBy date filter", () => {
    const filterId = "550e8400-e29b-41d4-a716-446655440000"

    it("should sort items by a date filter start date (newest first)", () => {
      // Arrange
      const items = [
        createItem({
          title: "Oldest",
          dateTagged: [{ id: filterId, date: "2023-01-01" }],
        }),
        createItem({
          title: "Newest",
          dateTagged: [{ id: filterId, date: "2023-12-31" }],
        }),
        createItem({
          title: "Middle",
          dateTagged: [{ id: filterId, date: "2023-06-15" }],
        }),
      ]

      // Act
      const sorted = sortCollectionItems({
        items,
        sortOrder: `date-filter-${filterId}-desc`,
      })

      // Assert
      expect(sorted.map((item) => item.title)).toEqual([
        "Newest",
        "Middle",
        "Oldest",
      ])
    })

    it("should sort items by a date filter start date (oldest first)", () => {
      // Arrange
      const items = [
        createItem({
          title: "Oldest",
          dateTagged: [{ id: filterId, date: "2023-01-01" }],
        }),
        createItem({
          title: "Newest",
          dateTagged: [{ id: filterId, date: "2023-12-31" }],
        }),
        createItem({
          title: "Middle",
          dateTagged: [{ id: filterId, date: "2023-06-15" }],
        }),
      ]

      // Act
      const sorted = sortCollectionItems({
        items,
        sortOrder: `date-filter-${filterId}-asc`,
      })

      // Assert
      expect(sorted.map((item) => item.title)).toEqual([
        "Oldest",
        "Middle",
        "Newest",
      ])
    })

    it("should place items without the date filter value at the end", () => {
      // Arrange
      const items = [
        createItem({
          title: "No date",
        }),
        createItem({
          title: "Has date",
          dateTagged: [{ id: filterId, date: "2023-06-15" }],
        }),
      ]

      // Act
      const sorted = sortCollectionItems({
        items,
        sortOrder: `date-filter-${filterId}-asc`,
      })

      // Assert
      expect(sorted.map((item) => item.title)).toEqual(["Has date", "No date"])
    })

    it("should use title A → Z as a tiebreaker for the same date filter date", () => {
      // Arrange
      const items = [
        createItem({
          title: "Zebra",
          dateTagged: [{ id: filterId, date: "2023-06-15" }],
        }),
        createItem({
          title: "Alpha",
          dateTagged: [{ id: filterId, date: "2023-06-15" }],
        }),
      ]

      // Act
      const sorted = sortCollectionItems({
        items,
        sortOrder: `date-filter-${filterId}-desc`,
      })

      // Assert
      expect(sorted.map((item) => item.title)).toEqual(["Alpha", "Zebra"])
    })

    it("should sort by last modified when date filter dates and titles are equal", () => {
      // Arrange
      const items = [
        createItem({
          title: "Same title",
          lastModified: "2025-01-01T12:00:00Z",
          dateTagged: [{ id: filterId, date: "2023-06-15" }],
        }),
        createItem({
          title: "Same title",
          lastModified: "2025-03-01T12:00:00Z",
          dateTagged: [{ id: filterId, date: "2023-06-15" }],
        }),
        createItem({
          title: "Same title",
          lastModified: "2025-02-01T12:00:00Z",
          dateTagged: [{ id: filterId, date: "2023-06-15" }],
        }),
      ]

      // Act
      const sorted = sortCollectionItems({
        items,
        sortOrder: `date-filter-${filterId}-desc`,
      })

      // Assert
      expect(sorted.map((item) => item.lastModified)).toEqual([
        "2025-03-01T12:00:00Z",
        "2025-02-01T12:00:00Z",
        "2025-01-01T12:00:00Z",
      ])
    })

    it("should sort by last modified rather than title when date filter dates are equal", () => {
      // Arrange
      const items = [
        createItem({
          title: "Alpha",
          lastModified: "2025-01-01T12:00:00Z",
          dateTagged: [{ id: filterId, date: "2023-06-15" }],
        }),
        createItem({
          title: "Zebra",
          lastModified: "2025-03-01T12:00:00Z",
          dateTagged: [{ id: filterId, date: "2023-06-15" }],
        }),
      ]

      // Act
      const sorted = sortCollectionItems({
        items,
        sortOrder: `date-filter-${filterId}-desc`,
      })

      // Assert
      expect(sorted.map((item) => item.title)).toEqual(["Zebra", "Alpha"])
    })

    it("should fall back to publish date when both items lack the date filter value", () => {
      // Arrange
      const items = [
        createItem({
          title: "Older publish",
          date: new Date("2023-01-01"),
        }),
        createItem({
          title: "Newer publish",
          date: new Date("2023-12-31"),
        }),
      ]

      // Act
      const sorted = sortCollectionItems({
        items,
        sortOrder: `date-filter-${filterId}-desc`,
      })

      // Assert
      expect(sorted.map((item) => item.title)).toEqual([
        "Newer publish",
        "Older publish",
      ])
    })
  })

  describe("malformed sortOrder", () => {
    it("should sort by published date newest first instead of trusting dirty data", () => {
      // Arrange
      const items = [
        createItem({ title: "Oldest", date: new Date("2023-01-01") }),
        createItem({ title: "Newest", date: new Date("2023-12-31") }),
        createItem({ title: "Middle", date: new Date("2023-06-15") }),
      ]

      // Act
      const sorted = sortCollectionItems({
        items,
        sortOrder: "totally-made-up",
      })

      // Assert
      expect(sorted.map((item) => item.title)).toEqual([
        "Newest",
        "Middle",
        "Oldest",
      ])
    })
  })
})
