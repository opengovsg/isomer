import type { SearchResultResource } from "~/server/modules/resource/resource.types"
import type { ResourceType } from "~prisma/generated/generatedEnums"
import { useDebounce } from "@uidotdev/usehooks"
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

  const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } =
    trpc.resource.search.useInfiniteQuery(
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

  const matchedResources = useMemo((): SearchResultResource[] => {
    return data?.pages.flatMap((page) => page.resources) ?? []
  }, [data])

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
  }
}
