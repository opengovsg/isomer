import type {
  ResourceItemContent,
  ResourceOrderByOption,
} from "~/schemas/resource"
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
    },
  )

  const useResourceIdsFromSearch = !!resourceIds

  // Accumulated ancestry results for browse mode, keyed by resource id.
  // Storing in a ref means each Load-more triggers at most one new ancestry
  // request for the new page's items; prior pages are served from this cache
  // rather than being re-queried on every render within the same mount.
  const ancestryCacheRef = useRef<Map<string, ResourceItemContent[]>>(new Map())

  const allBrowseIds = pages
    .flatMap(({ items }) => items)
    .map((item) => item.id)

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

  // Merge completed query results into the cache so subsequent renders (and
  // subsequent Load-more clicks) don't re-query the same ids. The mutation is
  // idempotent (same id → same stack), so repeating it is safe.
  if (!isFetchingAncestry && !hasAncestryError && !useResourceIdsFromSearch) {
    for (const query of ancestryQueries) {
      for (const stack of query.data ?? []) {
        // Stacks are ordered root → ... → self, so the resource the stack
        // was requested for is the last element, not the first.
        const self = lastResourceItemInAncestryStack(stack)
        if (self) ancestryCacheRef.current.set(self.id, stack)
      }
    }
  }

  // Ancestry rows come back unordered, so key them by id to keep search ranking.
  const searchStacksById = new Map(
    ancestryQueries
      .flatMap((query) => query.data ?? [])
      .map((stack) => [lastResourceItemInAncestryStack(stack)?.id, stack]),
  )

  const resourceItemsWithAncestryStack =
    isLoadingChildren || isFetchingAncestry || hasAncestryError
      ? undefined
      : (useResourceIdsFromSearch
          ? (resourceIds ?? []).map((id) => searchStacksById.get(id))
          : allBrowseIds.map((id) => ancestryCacheRef.current.get(id))
        ).filter((stack): stack is ResourceItemContent[] => stack !== undefined)

  return {
    resourceItemsWithAncestryStack,
    totalCount: isLoadingChildren ? undefined : pages[0]?.totalCount,
    hasAncestryError,
    isRetryingAncestry: ancestryQueries.some((query) => query.isFetching),
    retryAncestry: () => {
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
