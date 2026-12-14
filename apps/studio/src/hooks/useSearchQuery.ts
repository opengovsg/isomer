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

  const {
    data,
    isLoading,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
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

  // An edit between Load mores can shift a match across offset pages; drop
  // repeats so each match renders once.
  // ponytail: a shifted match can also be skipped until the next search; move
  // to keyset pagination if that bites.
  const matchedResourcePages = useMemo((): SearchResultResource[][] => {
    const seenIds = new Set<string>()
    return (data?.pages ?? []).map((page) =>
      page.resources.filter(({ id }) => {
        if (seenIds.has(id)) {
          return false
        }
        seenIds.add(id)
        return true
      }),
    )
  }, [data])

  const matchedResources = useMemo(
    () => matchedResourcePages.flat(),
    [matchedResourcePages],
  )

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
    matchedResourcePages,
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
