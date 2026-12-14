import { renderHook } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { useSearchQuery } from "../useSearchQuery"

const useInfiniteQuery = vi.hoisted(() => vi.fn())
vi.mock("~/utils/trpc", () => ({
  trpc: { resource: { search: { useInfiniteQuery } } },
}))

const makeResource = (id: string) => ({
  id,
  title: id,
  type: "Page",
  parentId: null,
  lastUpdatedAt: null,
  fullPermalink: id,
})

const makePage = (ids: string[], totalCount = 3) => ({
  totalCount,
  resources: ids.map(makeResource),
  recentlyEdited: [],
  nextOffset: null,
})

describe("useSearchQuery", () => {
  it("drops repeated matches and refetches from the first page when offset pages overlap", () => {
    // Arrange - match "2" was edited between Load mores, so it reappears on page 2
    const refetch = vi.fn()
    useInfiniteQuery.mockReturnValue({
      data: { pages: [makePage(["1", "2"]), makePage(["2", "3"])] },
      refetch,
    })

    // Act
    const { result } = renderHook(() =>
      useSearchQuery({ siteId: "1", resourceTypes: [] }),
    )

    // Assert
    expect(result.current.matchedResources.map(({ id }) => id)).toEqual([
      "1",
      "2",
      "3",
    ])
    expect(refetch).toHaveBeenCalledTimes(1)
  })

  it("refetches from the first page when a later page reports a different total", () => {
    // Arrange - one of the first 10 of 11 matches was renamed away, so page 2
    // skips past match 11 and comes back empty
    const refetch = vi.fn()
    const firstTenIds = Array.from({ length: 10 }, (_, i) => String(i + 1))
    useInfiniteQuery.mockReturnValue({
      data: { pages: [makePage(firstTenIds, 11), makePage([], 10)] },
      refetch,
    })

    // Act
    renderHook(() => useSearchQuery({ siteId: "1", resourceTypes: [] }))

    // Assert
    expect(refetch).toHaveBeenCalledTimes(1)
  })

  it("does not refetch when offset pages are disjoint", () => {
    // Arrange
    const refetch = vi.fn()
    useInfiniteQuery.mockReturnValue({
      data: { pages: [makePage(["1", "2"]), makePage(["3"])] },
      refetch,
    })

    // Act
    renderHook(() => useSearchQuery({ siteId: "1", resourceTypes: [] }))

    // Assert
    expect(refetch).not.toHaveBeenCalled()
  })
})
