import type { ResourceItemContent } from "~/schemas/resource"
import type { SearchResultResource } from "~/server/modules/resource/resource.types"
import { Box, Flex, Skeleton, Text, VStack } from "@chakra-ui/react"
import { Button } from "@opengovsg/design-system-react"
import { Suspense, useCallback, useEffect, useMemo, useState } from "react"
import { useSearchQuery } from "~/hooks/useSearchQuery"
import { ResourceType } from "~prisma/generated/generatedEnums"

import {
  LoadingResourceItemsResults,
  SuspendableContent,
} from "./ResourceSelectorContent"
import { LoadingHeader, SuspendableHeader } from "./ResourceSelectorHeader"
import { SearchBar } from "./SearchBar"
import { useResourceQuery } from "./useResourceQuery"
import { useResourceSelector } from "./useResourceSelector"
import { useResourceStack } from "./useResourceStack"
import { lastResourceItemInAncestryStack } from "./utils"

const FILE_EXPLORER_DEFAULT_HEIGHT_IN_REM = 17.5

interface ResourceSelectorProps {
  interactionType: "link" | "move"
  siteId: number
  onChange: (resourceId: string | null, fullPermalink: string) => void
  selectedResourceId?: string
  existingResource?: ResourceItemContent
  fileExplorerHeight?: number
  // Whether to render the "You selected ..." preview box below the tree.
  // Defaults to true; the move modal hides it in favour of its own notice.
  showSelectedResourcePreview?: boolean
}

const LINK_RESOURCE_TYPES = [
  ResourceType.Page,
  ResourceType.Folder,
  ResourceType.Collection,
  ResourceType.CollectionPage,
]

const getMoveSearchResourceTypes = (
  existingResource: ResourceItemContent | undefined,
) => {
  if (
    existingResource?.type === ResourceType.CollectionPage ||
    existingResource?.type === ResourceType.CollectionLink
  ) {
    return [ResourceType.Collection]
  }

  return [ResourceType.Folder]
}

const SuspensableResourceSelector = ({
  interactionType,
  siteId,
  onChange,
  selectedResourceId,
  existingResource,
  fileExplorerHeight = FILE_EXPLORER_DEFAULT_HEIGHT_IN_REM,
  showSelectedResourcePreview = true,
  searchQuery,
  isLoading,
  matchedResources,
  clearSearchValue,
}: ResourceSelectorProps & {
  searchQuery: string
  isLoading: boolean
  matchedResources: SearchResultResource[]
  clearSearchValue: () => void
}) => {
  const isSearchQueryEmpty: boolean = searchQuery.trim().length === 0

  // The folder opened from the search results, so Back can return to them.
  const [openedFromSearch, setOpenedFromSearch] = useState<{
    query: string
    folderId: string
  }>()
  // Set by Back to results; the folder is reselected once results refresh.
  const [pendingReselect, setPendingReselect] = useState<{
    query: string
    folderId: string
  }>()
  // Reset during render, not in an effect, so the old folder never renders
  // for a frame under a new search.
  if (openedFromSearch && openedFromSearch.query !== searchQuery) {
    setOpenedFromSearch(undefined)
  }
  if (pendingReselect && pendingReselect.query !== searchQuery) {
    setPendingReselect(undefined)
  }

  const isBrowsing = isSearchQueryEmpty || !!openedFromSearch
  const hasAdditionalLeftPadding: boolean = isBrowsing

  const {
    rootPage,
    fullPermalink,
    moveDestPermalink,
    moveDest,
    parentDest,
    resourceStack,
    isResourceHighlighted,
    setIsResourceHighlighted,
    setResourceStack,
    removeFromStack,
  } = useResourceStack({
    siteId,
    selectedResourceId,
    existingResource,
  })

  const {
    resourceItemsWithAncestryStack,
    hasAncestryError,
    isRetryingAncestry,
    retryAncestry,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useResourceQuery({
    siteId,
    moveDest,
    parentDest,
    isResourceHighlighted,
    showOnlyContainers: interactionType === "move",
    resourceIds: isBrowsing
      ? undefined
      : matchedResources.map((resource) => resource.id),
  })

  const {
    isResourceIdHighlighted,
    isHomeHighlighted,
    isResourceItemDisabled,
    hasParentInStack,
    handleClickBackButton,
    handleClickResourceItem,
  } = useResourceSelector({
    interactionType,
    siteId,
    moveDest,
    resourceStack,
    isResourceHighlighted,
    setIsResourceHighlighted,
    existingResource,
    setResourceStack,
    removeFromStack,
    onChange,
    onOpenItem: (stack) => {
      const folderId = lastResourceItemInAncestryStack(stack)?.id
      if (!isBrowsing && folderId) {
        setOpenedFromSearch({ query: searchQuery, folderId })
      }
    },
  })

  const shownFolder = isResourceHighlighted ? parentDest : moveDest
  const isBackToResults =
    !!openedFromSearch && shownFolder?.id === openedFromSearch.folderId

  const handleClickBackToResults = useCallback(() => {
    setPendingReselect(openedFromSearch)
    setOpenedFromSearch(undefined)
  }, [openedFromSearch])

  // The editor's own pick wins over a reselect still waiting on results.
  const handleClickResultItem = useCallback(
    (resourceItemWithAncestryStack: ResourceItemContent[]) => {
      setPendingReselect(undefined)
      handleClickResourceItem(resourceItemWithAncestryStack)
    },
    [handleClickResourceItem],
  )

  // The folder may have moved or been deleted since it was opened, so take
  // its path from the refreshed results, not from when it was opened.
  useEffect(() => {
    if (
      !pendingReselect ||
      !resourceItemsWithAncestryStack ||
      isRetryingAncestry
    ) {
      return
    }

    setPendingReselect(undefined)
    const folderStack = resourceItemsWithAncestryStack.find(
      (stack) =>
        lastResourceItemInAncestryStack(stack)?.id === pendingReselect.folderId,
    )
    if (folderStack) {
      handleClickResourceItem(folderStack)
      return
    }

    setResourceStack([])
    setIsResourceHighlighted(false)
    onChange(null, "")
  }, [
    pendingReselect,
    resourceItemsWithAncestryStack,
    isRetryingAncestry,
    handleClickResourceItem,
    setResourceStack,
    setIsResourceHighlighted,
    onChange,
  ])

  const renderedHeader = useMemo(() => {
    return (
      <Suspense fallback={<LoadingHeader />}>
        <SuspendableHeader
          isBrowsing={isBrowsing}
          hasParentInStack={hasParentInStack}
          handleClickBackButton={
            isBackToResults ? handleClickBackToResults : handleClickBackButton
          }
          backButtonLabel={
            isBackToResults
              ? `Back to results for "${searchQuery}"`
              : "Back to parent folder"
          }
          resourceItemsWithAncestryStack={resourceItemsWithAncestryStack}
          handleOnClick={() =>
            handleClickResourceItem([
              {
                title: "Home",
                permalink: "",
                type: ResourceType.RootPage,
                id: rootPage.id,
                parentId: null,
              },
            ])
          }
          searchQuery={searchQuery}
          isLoading={isLoading}
          isHomeHighlighted={isHomeHighlighted}
        />
      </Suspense>
    )
  }, [
    isBrowsing,
    hasParentInStack,
    isBackToResults,
    handleClickBackToResults,
    handleClickBackButton,
    resourceItemsWithAncestryStack,
    handleClickResourceItem,
    searchQuery,
    isLoading,
    isHomeHighlighted,
    rootPage.id,
  ])

  const renderedContent = useMemo(() => {
    return (
      <Suspense fallback={<LoadingResourceItemsResults />}>
        <SuspendableContent
          resourceItemsWithAncestryStack={resourceItemsWithAncestryStack}
          hasError={hasAncestryError}
          isRetrying={isRetryingAncestry}
          onRetry={retryAncestry}
          isResourceIdHighlighted={isResourceIdHighlighted}
          isResourceItemDisabled={isResourceItemDisabled}
          hasAdditionalLeftPadding={hasAdditionalLeftPadding}
          handleClickResourceItem={handleClickResultItem}
          isBrowsing={isBrowsing}
          searchQuery={searchQuery}
          clearSearchValue={clearSearchValue}
          isLoading={isLoading}
        />
      </Suspense>
    )
  }, [
    resourceItemsWithAncestryStack,
    hasAncestryError,
    isRetryingAncestry,
    retryAncestry,
    isResourceIdHighlighted,
    isResourceItemDisabled,
    hasAdditionalLeftPadding,
    handleClickResultItem,
    isBrowsing,
    searchQuery,
    clearSearchValue,
    isLoading,
  ])

  return (
    <>
      <Box
        borderRadius="md"
        border="1px solid"
        borderColor="base.divider.strong"
        w="full"
        py="0.75rem"
        px="0.5rem"
        h={`${fileExplorerHeight}rem`}
        overflowY="auto"
        display="flex"
        flexDirection="column"
        gap="0.25rem"
      >
        {renderedHeader}
        {renderedContent}
        {hasNextPage && !hasAncestryError && (
          <Button
            variant="link"
            py="0.5rem"
            pl={hasAdditionalLeftPadding ? "2.25rem" : "1rem"}
            size="xs"
            isLoading={isFetchingNextPage}
            onClick={() => fetchNextPage()}
          >
            Load more
          </Button>
        )}
      </Box>
      {showSelectedResourcePreview && (
        <Box bg="utility.feedback.info-subtle" p="0.75rem" w="full">
          <Flex flexDirection="column" gap="0.25rem">
            <Text textStyle="caption-1">You selected /{fullPermalink}</Text>
            {existingResource && (
              <Text textStyle="caption-2">
                The URL for "{existingResource.title}" will change to /
                {moveDestPermalink}
              </Text>
            )}
          </Flex>
        </Box>
      )}
    </>
  )
}

export const ResourceSelector = (props: ResourceSelectorProps) => {
  const resourceTypes =
    props.interactionType === "move"
      ? getMoveSearchResourceTypes(props.existingResource)
      : LINK_RESOURCE_TYPES

  const {
    searchValue,
    setSearchValue,
    debouncedSearchTerm: searchQuery,
    isLoading,
    matchedResources,
    clearSearchValue,
  } = useSearchQuery({
    siteId: String(props.siteId),
    resourceTypes,
  })

  return (
    <VStack gap="0.5rem" w="full">
      <SearchBar searchValue={searchValue} setSearchValue={setSearchValue} />
      <Suspense
        fallback={
          <Skeleton
            w="full"
            h={`${props.fileExplorerHeight ?? FILE_EXPLORER_DEFAULT_HEIGHT_IN_REM + 4.25}rem`}
          />
        }
      >
        <SuspensableResourceSelector
          {...props}
          searchQuery={searchQuery}
          isLoading={isLoading}
          matchedResources={matchedResources}
          clearSearchValue={clearSearchValue}
        />
      </Suspense>
    </VStack>
  )
}
