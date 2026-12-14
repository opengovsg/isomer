import type { ResourceItemContent } from "~/schemas/resource"
import { renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { MAX_BATCH_RESOURCE_IDS } from "~/schemas/resource"
import { ResourceType } from "~prisma/generated/generatedEnums"

import { useResourceQuery } from "./useResourceQuery"

// Captures the input passed to each getBatchAncestryWithSelf request so we can
// assert that no single request exceeds the endpoint's MAX_BATCH_RESOURCE_IDS
// cap (the regression behind ISOM-2384).
const batchAncestryInputsSpy = vi.hoisted(() =>
  vi.fn<(input: { siteId: string; resourceIds: string[] }) => void>(),
)

const childrenState = vi.hoisted<{
  pages: {
    items: {
      id: string
      title: string
      permalink: string
      parentId: string | null
    }[]
    nextOffset: number | null
  }[]
}>(() => ({ pages: [] }))

// Ids in this set make their containing chunk's ancestry query report as
// errored (data: undefined, isError: true) instead of echoing success.
const ancestryErrorState = vi.hoisted<{ erroringIds: Set<string> }>(() => ({
  erroringIds: new Set(),
}))

// The real endpoint returns stacks in no guaranteed order; reversing them
// catches code that renders in response order instead of requested order.
const ancestryOrderState = vi.hoisted(() => ({ reverse: false }))

// Ids in this set make their containing chunk's ancestry query still loading
const ancestryPendingState = vi.hoisted<{ pendingIds: Set<string> }>(() => ({
  pendingIds: new Set(),
}))

vi.mock("~/utils/trpc", () => {
  const useInfiniteQuery = () => ({
    data: { pages: childrenState.pages },
    fetchNextPage: vi.fn(),
    hasNextPage: false,
    isFetchingNextPage: false,
    isLoading: false,
  })

  return {
    trpc: {
      resource: {
        getChildrenOf: { useInfiniteQuery },
        getFolderChildrenOf: { useInfiniteQuery },
      },
      useQueries: (
        buildQueries: (t: {
          resource: {
            getBatchAncestryWithSelf: (
              input: { siteId: string; resourceIds: string[] },
              opts: unknown,
            ) => { input: { resourceIds: string[] } }
          }
        }) => { input: { resourceIds: string[] } }[],
      ) => {
        const queries = buildQueries({
          resource: {
            getBatchAncestryWithSelf: (input, _opts) => {
              batchAncestryInputsSpy(input)
              return { input }
            },
          },
        })
        // Echo each requested id back as a root -> self ancestry stack (the
        // real endpoint orders stacks root-first, self-last) so the combined
        // result mirrors the requested ids and tests catch code that
        // incorrectly assumes the requested resource is at index 0, unless
        // the chunk contains an id marked to simulate an error.
        return queries.map((query) => {
          if (
            query.input.resourceIds.some((id) =>
              ancestryErrorState.erroringIds.has(id),
            )
          ) {
            return { isLoading: false, isError: true, data: undefined }
          }
          if (
            query.input.resourceIds.some((id) =>
              ancestryPendingState.pendingIds.has(id),
            )
          ) {
            return {
              isLoading: true,
              isFetching: true,
              isError: false,
              data: undefined,
            }
          }
          const ids = ancestryOrderState.reverse
            ? query.input.resourceIds.toReversed()
            : query.input.resourceIds
          return {
            isLoading: false,
            isError: false,
            data: ids.map((id) => [
              {
                id: `root-of-${id}`,
                title: `root-of-${id}`,
                permalink: `root-of-${id}`,
                type: ResourceType.Folder,
                parentId: null,
              } satisfies ResourceItemContent,
              {
                id,
                title: id,
                permalink: id,
                type: ResourceType.Page,
                parentId: `root-of-${id}`,
              } satisfies ResourceItemContent,
            ]),
          }
        })
      },
    },
  }
})

const makePage = (start: number, count: number, nextOffset: number | null) => ({
  items: Array.from({ length: count }, (_, index) => {
    const id = String(start + index)
    return { id, title: id, permalink: id, parentId: `root-of-${id}` }
  }),
  nextOffset,
})

// Matches the stack the ancestry mock echoes back for the same id
const makeSearchResults = (ids: string[]) =>
  ids.map((id) => ({ id, title: id, fullPermalink: `root-of-${id}/${id}` }))

const makeIds = (start: number, count: number) =>
  Array.from({ length: count }, (_, index) => String(start + index))

const defaultProps = {
  siteId: 1,
  moveDest: undefined,
  parentDest: undefined,
  isResourceHighlighted: false,
  showOnlyContainers: false,
}

describe("useResourceQuery", () => {
  beforeEach(() => {
    batchAncestryInputsSpy.mockClear()
    childrenState.pages = []
    ancestryErrorState.erroringIds.clear()
    ancestryOrderState.reverse = false
    ancestryPendingState.pendingIds.clear()
  })

  it("splits ancestry requests into chunks within MAX_BATCH_RESOURCE_IDS when more children are loaded", () => {
    // Arrange - two loaded pages worth of children exceed the per-request cap
    childrenState.pages = [
      makePage(0, MAX_BATCH_RESOURCE_IDS, MAX_BATCH_RESOURCE_IDS),
      makePage(MAX_BATCH_RESOURCE_IDS, MAX_BATCH_RESOURCE_IDS, null),
    ]

    // Act
    const { result } = renderHook(() => useResourceQuery(defaultProps))

    // Assert - one request per chunk, none exceeding the cap, all ids kept
    expect(batchAncestryInputsSpy).toHaveBeenCalledTimes(2)
    for (const [input] of batchAncestryInputsSpy.mock.calls) {
      expect(input.resourceIds.length).toBeLessThanOrEqual(
        MAX_BATCH_RESOURCE_IDS,
      )
    }
    expect(result.current.resourceItemsWithAncestryStack).toHaveLength(
      MAX_BATCH_RESOURCE_IDS * 2,
    )
  })

  it("issues a single ancestry request when children fit within the cap", () => {
    // Arrange
    childrenState.pages = [makePage(0, 10, null)]

    // Act
    const { result } = renderHook(() => useResourceQuery(defaultProps))

    // Assert
    expect(batchAncestryInputsSpy).toHaveBeenCalledTimes(1)
    expect(result.current.resourceItemsWithAncestryStack).toHaveLength(10)
    // Each browsed id must resolve to its own stack (keyed by the last,
    // "self" element), not get lost behind its root ancestor's id.
    const ids = result.current.resourceItemsWithAncestryStack?.map(
      (stack) => stack[stack.length - 1]?.id,
    )
    expect(ids).toEqual(Array.from({ length: 10 }, (_, i) => String(i)))
  })

  it("issues exactly one ancestry request per Load-more rather than re-querying all loaded pages", () => {
    // Arrange - initial single page
    childrenState.pages = [
      makePage(0, MAX_BATCH_RESOURCE_IDS, MAX_BATCH_RESOURCE_IDS),
    ]
    const { result, rerender } = renderHook(() =>
      useResourceQuery(defaultProps),
    )

    expect(batchAncestryInputsSpy).toHaveBeenCalledTimes(1)
    batchAncestryInputsSpy.mockClear()

    // Act - simulate Load more (second page added)
    childrenState.pages = [
      makePage(0, MAX_BATCH_RESOURCE_IDS, MAX_BATCH_RESOURCE_IDS),
      makePage(MAX_BATCH_RESOURCE_IDS, MAX_BATCH_RESOURCE_IDS, null),
    ]
    rerender()

    // Assert - only page 2's ids queried, not all accumulated ids
    expect(batchAncestryInputsSpy).toHaveBeenCalledTimes(1)
    expect(result.current.resourceItemsWithAncestryStack).toHaveLength(
      MAX_BATCH_RESOURCE_IDS * 2,
    )
  })

  it("leaves the combined result unresolved rather than silently dropping resources when an ancestry chunk errors", () => {
    // Arrange - two chunks; the second chunk's ids will error out
    childrenState.pages = [
      makePage(0, MAX_BATCH_RESOURCE_IDS, MAX_BATCH_RESOURCE_IDS),
      makePage(MAX_BATCH_RESOURCE_IDS, MAX_BATCH_RESOURCE_IDS, null),
    ]
    ancestryErrorState.erroringIds.add(String(MAX_BATCH_RESOURCE_IDS))

    // Act
    const { result } = renderHook(() => useResourceQuery(defaultProps))

    // Assert - `undefined` (still "loading") rather than a 25-item partial
    // result masquerading as the complete list.
    expect(result.current.resourceItemsWithAncestryStack).toBeUndefined()
  })

  it("issues ancestry requests only for newly loaded search results on Load-more", () => {
    // Arrange - first page of search results
    const { result, rerender } = renderHook(
      ({ searchResults }) =>
        useResourceQuery({ ...defaultProps, searchResults }),
      { initialProps: { searchResults: makeSearchResults(makeIds(0, 10)) } },
    )
    batchAncestryInputsSpy.mockClear()

    // Act - second page of search results appended
    rerender({ searchResults: makeSearchResults(makeIds(0, 20)) })

    // Assert
    expect(batchAncestryInputsSpy).toHaveBeenCalledTimes(1)
    expect(batchAncestryInputsSpy.mock.calls[0]?.[0].resourceIds).toEqual(
      makeIds(10, 10),
    )
    expect(result.current.resourceItemsWithAncestryStack).toHaveLength(20)
  })

  it("keeps search results in ranked order regardless of ancestry response order", () => {
    // Arrange
    ancestryOrderState.reverse = true
    const searchResults = makeSearchResults(["3", "1", "2"])

    // Act
    const { result } = renderHook(() =>
      useResourceQuery({ ...defaultProps, searchResults }),
    )

    // Assert
    const ids = result.current.resourceItemsWithAncestryStack?.map(
      (stack) => stack[stack.length - 1]?.id,
    )
    expect(ids).toEqual(["3", "1", "2"])
  })

  it("refetches a cached ancestry stack once search reports the resource moved", () => {
    // Arrange - ancestry for "1" cached from the first search
    const { rerender } = renderHook(
      ({ searchResults }) =>
        useResourceQuery({ ...defaultProps, searchResults }),
      { initialProps: { searchResults: makeSearchResults(["1"]) } },
    )
    batchAncestryInputsSpy.mockClear()

    // Act - another editor moved "1", so a fresh search returns a new path
    rerender({
      searchResults: [{ id: "1", title: "1", fullPermalink: "new-folder/1" }],
    })

    // Assert
    expect(batchAncestryInputsSpy).toHaveBeenCalledWith(
      expect.objectContaining({ resourceIds: ["1"] }),
    )
  })

  it("keeps resolved rows visible while the next page's ancestry loads", () => {
    // Arrange - page 1 resolved
    childrenState.pages = [makePage(0, 10, 10)]
    const { result, rerender } = renderHook(() =>
      useResourceQuery(defaultProps),
    )

    // Act - Load more adds page 2, whose ancestry is still loading
    ancestryPendingState.pendingIds.add("10")
    childrenState.pages = [makePage(0, 10, 10), makePage(10, 10, null)]
    rerender()

    // Assert
    expect(result.current.resourceItemsWithAncestryStack).toHaveLength(10)
    expect(result.current.isFetchingAncestry).toBe(true)
  })

  it("refetches a cached ancestry stack once browsing lists the resource under a new parent", () => {
    // Arrange - ancestry for "1" cached from a search, under "root-of-1"
    const { rerender } = renderHook<
      ReturnType<typeof useResourceQuery>,
      { searchResults: ReturnType<typeof makeSearchResults> | undefined }
    >(
      ({ searchResults }) =>
        useResourceQuery({ ...defaultProps, searchResults }),
      { initialProps: { searchResults: makeSearchResults(["1"]) } },
    )
    batchAncestryInputsSpy.mockClear()

    // Act - search cleared; another editor moved "1" into the folder browsed
    childrenState.pages = [
      {
        items: [{ id: "1", title: "1", permalink: "1", parentId: "other" }],
        nextOffset: null,
      },
    ]
    rerender({ searchResults: undefined })

    // Assert
    expect(batchAncestryInputsSpy).toHaveBeenCalledWith(
      expect.objectContaining({ resourceIds: ["1"] }),
    )
  })
})
