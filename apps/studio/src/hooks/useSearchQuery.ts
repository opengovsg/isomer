import type { SearchResultResource } from "~/server/modules/resource/resource.types"
import type { ResourceType } from "~prisma/generated/generatedEnums"
import { useDebounce } from "@uidotdev/usehooks"
import { uniqBy } from "lodash-es"
import { useCallback, useEffect, useMemo, useState } from "react"
import { trpc } from "~/utils/trpc"

interface UseSearchQueryProps {
  siteId: string
  resourceTypes: ResourceType[]
  onSearchSuccess?: () => void
}
export const useSearchQuery = ({
  siteId,
  resourceTypes,
  onSearchSuccess,
}: UseSearchQueryProps) => {
  const [searchValue, setSearchValue] = useState("")
  const debouncedSearchTerm = useDebounce(searchValue, 300)

  const {
    data,
    isLoading,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    refetch,
  } = trpc.resource.search.useInfiniteQuery(
    {
      siteId,
      query: debouncedSearchTerm,
      resourceTypes,
    },
    {
      getNextPageParam: (lastPage) => lastPage.nextOffset,
    },
  )

  useEffect(() => {
    if (data) {
      onSearchSuccess?.()
    }
  }, [data, onSearchSuccess])

  const { matchedResources, hasInconsistentPages } = useMemo(() => {
    const pages = data?.pages ?? []
    const pagedResources = pages.flatMap((page) => page.resources)
    const uniqueResources: SearchResultResource[] = uniqBy(pagedResources, "id")
    return {
      matchedResources: uniqueResources,
      hasInconsistentPages:
        uniqueResources.length < pagedResources.length ||
        pages.some((page) => page.totalCount !== pages[0]?.totalCount),
    }
  }, [data])

  // Offset pages shift when matches are edited, added or removed between Load
  // mores, repeating or skipping rows; refetching every page from the first
  // re-reads one consistent ranking.
  // ponytail: an edit during the refetch can still shift rows; move to keyset
  // pagination if this recurs.
  useEffect(() => {
    if (hasInconsistentPages) {
      void refetch()
    }
  }, [hasInconsistentPages, refetch])

  const totalResultsCount = useMemo(() => {
    // Every page carries the same total, so summing them overcounts
    return data?.pages[0]?.totalCount ?? 0
  }, [data])

  const recentlyEditedResources = useMemo((): SearchResultResource[] => {
    return data?.pages[0]?.recentlyEdited ?? []
  }, [data])

  const clearSearchValue = useCallback(() => {
    setSearchValue("")
  }, [setSearchValue])

  return {
    searchValue,
    setSearchValue,
    debouncedSearchTerm,
    matchedResources,
    isLoading,
    totalResultsCount,
    recentlyEditedResources,
    clearSearchValue,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
  }
}
