import type {
  ResourceItemContent,
  ResourceOrderByOption,
} from "~/schemas/resource"
import { chunk } from "lodash-es"
import { useEffect, useRef } from "react"
import { MAX_BATCH_RESOURCE_IDS } from "~/schemas/resource"
import { trpc } from "~/utils/trpc"

import { lastResourceItemInAncestryStack } from "./utils"

interface UseResourceQueryProps {
  siteId: number
  moveDest: ResourceItemContent | undefined
  parentDest: ResourceItemContent | undefined
  isResourceHighlighted: boolean
  showOnlyContainers: boolean
  orderBy: ResourceOrderByOption
  resourceIds?: ResourceItemContent["id"][]
}

export const useResourceQuery = ({
  siteId,
  moveDest,
  parentDest,
  isResourceHighlighted,
  showOnlyContainers,
  orderBy,
  resourceIds,
}: UseResourceQueryProps) => {
  const queryFn = showOnlyContainers
    ? trpc.resource.getFolderChildrenOf.useInfiniteQuery
    : trpc.resource.getChildrenOf.useInfiniteQuery
  const {
    data: { pages } = {
      pages: [{ items: [], nextOffset: null, totalCount: 0 }],
    },
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading: isLoadingChildren,
    isError: isChildrenError,
    isFetching: isFetchingChildren,
    refetch: refetchChildren,
  } = queryFn(
    {
      resourceId:
        (isResourceHighlighted ? parentDest?.id : moveDest?.id) ?? null,
      siteId: String(siteId),
      limit: MAX_BATCH_RESOURCE_IDS,
      orderBy,
    },
    {
      getNextPageParam: (lastPage) => lastPage.nextOffset,
      // Ranked by last edit, so a save elsewhere must show on the next open
      staleTime: 0,
    },
  )

  const useResourceIdsFromSearch = !!resourceIds

  // Accumulated ancestry results for browse mode, keyed by resource id.
  // Storing in a ref means each Load-more triggers at most one new ancestry
  // request for the new page's items; prior pages are served from this cache
  // rather than being re-queried on every render within the same mount.
  const ancestryCacheRef = useRef<Map<string, ResourceItemContent[]>>(new Map())

  const loadedIds = pages.flatMap(({ items }) => items).map((item) => item.id)
  const allBrowseIds = [...new Set(loadedIds)]

  // A save between Load-more requests can move an unseen item above the loaded
  // pages, pushing a loaded row onto the next page and hiding the saved item.
  // Refetching every loaded page from offset 0 brings it back.
  const hasShiftedPages = allBrowseIds.length !== loadedIds.length
  useEffect(() => {
    if (hasShiftedPages && !isFetchingChildren) {
      void refetchChildren()
    }
  }, [hasShiftedPages, isFetchingChildren, refetchChildren])

  const idsToFetch = useResourceIdsFromSearch
    ? (resourceIds ?? [])
    : allBrowseIds.filter((id) => !ancestryCacheRef.current.has(id))

  // getBatchAncestryWithSelf caps each request at MAX_BATCH_RESOURCE_IDS to
  // bound the cost of its recursive ancestry query.
  const resourceIdChunks = chunk(idsToFetch, MAX_BATCH_RESOURCE_IDS)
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

  // Search ranking must survive the unordered ancestry rows, so search gets a
  // fresh map read in resourceIds order. Browse merges into the cache so later
  // Load-more clicks don't re-query the same ids (same id → same stack).
  const stacksById = useResourceIdsFromSearch
    ? new Map<string, ResourceItemContent[]>()
    : ancestryCacheRef.current
  if (!isFetchingAncestry && !hasAncestryError) {
    for (const query of ancestryQueries) {
      for (const stack of query.data ?? []) {
        // Stacks are ordered root → ... → self, so the resource the stack
        // was requested for is the last element, not the first.
        const self = lastResourceItemInAncestryStack(stack)
        if (self) stacksById.set(self.id, stack)
      }
    }
  }

  // Search doesn't use the children list, so its failure only blocks browsing
  const hasListError = !useResourceIdsFromSearch && isChildrenError
  const hasError = hasListError || hasAncestryError

  const resourceItemsWithAncestryStack =
    isLoadingChildren || isFetchingAncestry || hasError
      ? undefined
      : (useResourceIdsFromSearch ? (resourceIds ?? []) : allBrowseIds)
          .map((id) => stacksById.get(id))
          .filter(
            (stack): stack is ResourceItemContent[] => stack !== undefined,
          )

  return {
    resourceItemsWithAncestryStack,
    totalCount:
      isLoadingChildren || hasListError ? undefined : pages[0]?.totalCount,
    hasError,
    isRetrying:
      isFetchingChildren || ancestryQueries.some((query) => query.isFetching),
    retry: () => {
      if (hasListError) {
        void refetchChildren()
      }
      for (const query of ancestryQueries) {
        if (query.isError) void query.refetch()
      }
    },
    // oxlint-disable-next-line @typescript-eslint/no-empty-function
    fetchNextPage: useResourceIdsFromSearch ? () => {} : fetchNextPage,
    hasNextPage: useResourceIdsFromSearch ? false : hasNextPage,
    isFetchingNextPage: useResourceIdsFromSearch ? false : isFetchingNextPage,
  }
}
