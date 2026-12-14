import type { ResourceItemContent } from "~/schemas/resource"
import type { SearchResultResource } from "~/server/modules/resource/resource.types"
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
  searchResults?: Pick<SearchResultResource, "id" | "title" | "fullPermalink">[]
}

type ListedResource =
  | Pick<ResourceItemContent, "id" | "title" | "permalink" | "parentId">
  | Pick<SearchResultResource, "id" | "title" | "fullPermalink">

const isStack = (
  stack: ResourceItemContent[] | undefined,
): stack is ResourceItemContent[] => stack !== undefined

// A cached stack goes stale if another editor renames or moves the resource
// while the picker is open; the latest listing is the source of truth.
const isStackCurrent = (
  stack: ResourceItemContent[],
  resource: ListedResource,
) => {
  const self = lastResourceItemInAncestryStack(stack)
  if (self?.title !== resource.title) return false

  return "fullPermalink" in resource
    ? stack.map(({ permalink }) => permalink).join("/") ===
        resource.fullPermalink
    : self.permalink === resource.permalink &&
        self.parentId === resource.parentId
}

export const useResourceQuery = ({
  siteId,
  moveDest,
  parentDest,
  isResourceHighlighted,
  showOnlyContainers,
  searchResults,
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

  // Accumulated ancestry results keyed by resource id. Storing in a ref means
  // each Load-more (browse or search) triggers at most one new ancestry
  // request for the new page's items; prior pages are served from this cache
  // rather than being re-queried on every render within the same mount.
  const ancestryCacheRef = useRef<Map<string, ResourceItemContent[]>>(new Map())

  const resources: ListedResource[] =
    searchResults ?? pages.flatMap(({ items }) => items)

  const getCurrentStack = (resource: ListedResource) => {
    const stack = ancestryCacheRef.current.get(resource.id)
    return stack && isStackCurrent(stack, resource) ? stack : undefined
  }

  const idsToFetch = resources
    .filter((resource) => !getCurrentStack(resource))
    .map(({ id }) => id)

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
          // Ids are only requested again when their cached stack is out of
          // date, so a response cached under the same key is too
          staleTime: 0,
        },
      ),
    ),
  )

  // isFetching, not isLoading: a refetch can first serve the out-of-date
  // response cached under the same key
  const isFetchingAncestry = ancestryQueries.some((query) => query.isFetching)
  // Keep failed chunks out of the combined result and expose the error so
  // the picker can offer a retry instead of displaying partial results.
  const hasAncestryError = ancestryQueries.some((query) => query.isError)

  // Merge completed query results into the cache so subsequent renders (and
  // subsequent Load-more clicks) don't re-query the same ids. Newer results
  // overwrite stale stacks, so repeating the merge is safe.
  if (!isFetchingAncestry && !hasAncestryError) {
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

    // Map over the listing rather than the ancestry responses to keep the
    // order the search ranked them in. Out-of-date stacks stay hidden so an
    // old path is never selectable.
    const currentStacks = resources.map(getCurrentStack)

    if (!isFetchingAncestry) {
      return currentStacks.filter(isStack)
    }

    // While a later page's ancestry loads, keep the rows above it on screen
    const firstUnresolvedIndex = currentStacks.findIndex((stack) => !stack)
    const resolvedLeadingStacks = currentStacks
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
