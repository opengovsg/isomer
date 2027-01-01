import type { ResourceItemContent } from "~/schemas/resource"
import { chunk } from "lodash-es"
import { useRef } from "react"
import { MAX_BATCH_RESOURCE_IDS } from "~/schemas/resource"
import { trpc } from "~/utils/trpc"

import { lastResourceItemInAncestryStack } from "./utils"

interface UseResourceQueryProps {
  siteId: number
  moveDest: ResourceItemContent | undefined
  parentDest: ResourceItemContent | undefined
  isResourceHighlighted: boolean
  showOnlyContainers: boolean
  // Search result ids, grouped by the search page they arrived on
  searchResultIdPages?: ResourceItemContent["id"][][]
}

const isStack = (
  stack: ResourceItemContent[] | undefined,
): stack is ResourceItemContent[] => stack !== undefined

export const useResourceQuery = ({
  siteId,
  moveDest,
  parentDest,
  isResourceHighlighted,
  showOnlyContainers,
  searchResultIdPages,
}: UseResourceQueryProps) => {
  const queryFn = showOnlyContainers
    ? trpc.resource.getFolderChildrenOf.useInfiniteQuery
    : trpc.resource.getChildrenOf.useInfiniteQuery
  const {
    data: { pages } = { pages: [{ items: [], nextOffset: null }] },
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    isLoading: isLoadingChildren,
  } = queryFn(
    {
      resourceId:
        (isResourceHighlighted ? parentDest?.id : moveDest?.id) ?? null,
      siteId: String(siteId),
      limit: MAX_BATCH_RESOURCE_IDS,
    },
    {
      getNextPageParam: (lastPage) => lastPage.nextOffset,
    },
  )

  // Accumulated ancestry results for browse mode, keyed by resource id.
  // Storing in a ref means each Load-more triggers at most one new ancestry
  // request for the new page's items; prior pages are served from this cache
  // rather than being re-queried on every render within the same mount.
  const ancestryCacheRef = useRef<Map<string, ResourceItemContent[]>>(new Map())

  const allBrowseIds = pages
    .flatMap(({ items }) => items)
    .map((item) => item.id)

  // Search pages hold fewer ids than MAX_BATCH_RESOURCE_IDS, so one request
  // per page keeps every page's query key stable across Load-mores and React
  // Query caches it like any other query.
  const resourceIdChunks =
    searchResultIdPages?.filter((ids) => ids.length > 0) ??
    // getBatchAncestryWithSelf caps each request at MAX_BATCH_RESOURCE_IDS to
    // bound the cost of its recursive ancestry query.
    chunk(
      allBrowseIds.filter((id) => !ancestryCacheRef.current.has(id)),
      MAX_BATCH_RESOURCE_IDS,
    )
  const ancestryQueries = trpc.useQueries((t) =>
    resourceIdChunks.map((chunkedResourceIds) =>
      t.resource.getBatchAncestryWithSelf(
        {
          siteId: String(siteId),
          resourceIds: chunkedResourceIds,
        },
        {
          enabled: !isLoadingChildren,
        },
      ),
    ),
  )

  const isFetchingAncestry = ancestryQueries.some((query) => query.isLoading)
  // Keep failed chunks out of the combined result and expose the error so
  // the picker can offer a retry instead of displaying partial results.
  const hasAncestryError = ancestryQueries.some((query) => query.isError)

  // Merge completed browse results into the cache so subsequent renders (and
  // subsequent Load-more clicks) don't re-query the same ids. The mutation is
  // idempotent (same id → same stack), so repeating it is safe.
  if (!searchResultIdPages && !isFetchingAncestry && !hasAncestryError) {
    for (const query of ancestryQueries) {
      for (const stack of query.data ?? []) {
        // Stacks are ordered root → ... → self, so the resource the stack
        // was requested for is the last element, not the first.
        const self = lastResourceItemInAncestryStack(stack)
        if (self) ancestryCacheRef.current.set(self.id, stack)
      }
    }
  }

  const getResourceItemsWithAncestryStack = () => {
    if (isLoadingChildren || hasAncestryError) {
      return undefined
    }

    // Map over the listed ids rather than the ancestry responses, which come
    // back in no particular order, to keep the order the search ranked them in.
    const stacksInListOrder = searchResultIdPages
      ? resourceIdChunks.flatMap((ids, index) => {
          const stacksById = new Map(
            (ancestryQueries[index]?.data ?? []).map((stack) => [
              lastResourceItemInAncestryStack(stack)?.id,
              stack,
            ]),
          )
          return ids.map((id) => stacksById.get(id))
        })
      : allBrowseIds.map((id) => ancestryCacheRef.current.get(id))

    if (!isFetchingAncestry) {
      return stacksInListOrder.filter(isStack)
    }

    // While a later page's ancestry loads, keep the rows above it on screen
    const firstUnresolvedIndex = stacksInListOrder.findIndex((stack) => !stack)
    const resolvedLeadingStacks = stacksInListOrder
      .slice(0, firstUnresolvedIndex === -1 ? undefined : firstUnresolvedIndex)
      .filter(isStack)
    return resolvedLeadingStacks.length > 0 ? resolvedLeadingStacks : undefined
  }

  return {
    resourceItemsWithAncestryStack: getResourceItemsWithAncestryStack(),
    hasAncestryError,
    isRetryingAncestry: ancestryQueries.some((query) => query.isFetching),
    retryAncestry: () => {
      for (const query of ancestryQueries) {
        if (query.isError) void query.refetch()
      }
    },
    isFetchingAncestry,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
  }
}
