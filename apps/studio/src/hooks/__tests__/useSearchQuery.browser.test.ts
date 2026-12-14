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

const makePage = (ids: string[]) => ({
  totalCount: 3,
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
