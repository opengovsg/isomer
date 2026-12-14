import { renderHook } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { useSearchQuery } from "../useSearchQuery"

const useInfiniteQuery = vi.hoisted(() => vi.fn())
vi.mock("~/utils/trpc", () => ({
  trpc: { resource: { search: { useInfiniteQuery } } },
}))

const makePage = (ids: string[], totalCount: number) => ({
  totalCount,
  resources: ids.map((id) => ({
    id,
    title: id,
    type: "Page",
    parentId: null,
    lastUpdatedAt: null,
    fullPermalink: id,
  })),
  recentlyEdited: [],
  nextOffset: null,
})

describe("useSearchQuery", () => {
  it("keeps the first occurrence of a match that shifted onto a later page", () => {
    // Arrange - match "2" was edited between Load mores, so it reappears on page 2
    useInfiniteQuery.mockReturnValue({
      data: { pages: [makePage(["1", "2"], 3), makePage(["2", "3"], 3)] },
    })

    // Act
    const { result } = renderHook(() =>
      useSearchQuery({ siteId: "1", resourceTypes: [] }),
    )

    // Assert
    const toIds = (resources: { id: string }[]) => resources.map(({ id }) => id)
    expect(result.current.matchedResourcePages.map(toIds)).toEqual([
      ["1", "2"],
      ["3"],
    ])
    expect(toIds(result.current.matchedResources)).toEqual(["1", "2", "3"])
  })

  it("reports the total from the first page instead of summing every page", () => {
    // Arrange
    useInfiniteQuery.mockReturnValue({
      data: { pages: [makePage(["1", "2"], 3), makePage(["3"], 3)] },
    })

    // Act
    const { result } = renderHook(() =>
      useSearchQuery({ siteId: "1", resourceTypes: [] }),
    )

    // Assert
    expect(result.current.totalResultsCount).toBe(3)
  })
})
