import type { ResourceItemContent } from "~/schemas/resource"
import { Flex, HStack, Spacer, Text } from "@chakra-ui/react"
import { dataAttr } from "@chakra-ui/utils"
import { Button, Link } from "@opengovsg/design-system-react"
import { BiHomeAlt, BiLeftArrowAlt } from "react-icons/bi"

import type { ResourceItemProps } from "./ResourceItem"

const HomeHeader = ({
  handleOnClick,
  isHighlighted = false,
}: Pick<ResourceItemProps, "handleOnClick"> & { isHighlighted?: boolean }) => {
  return (
    <Button
      as={Flex}
      variant="clear"
      onClick={handleOnClick}
      cursor="pointer"
      w="full"
      px="0.75rem"
      py="0.375rem"
      color="base.content.default"
      alignItems="center"
      data-selected={dataAttr(isHighlighted)}
      _selected={{
        color: "interaction.main.default",
        bg: "interaction.muted.main.active",
        _hover: {
          color: "interaction.main.default",
          bg: "interaction.muted.main.active",
        },
      }}
    >
      <HStack spacing="0.25rem">
        <BiHomeAlt />
        <Text textStyle="caption-1">/</Text>
      </HStack>
      <Spacer />
      <Text
        color="base.content.medium"
        textTransform="uppercase"
        textStyle="caption-1"
        overflow="hidden"
        textOverflow="ellipsis"
        whiteSpace="nowrap"
      >
        Home
      </Text>
    </Button>
  )
}

const BackButtonHeader = ({
  handleOnClick,
}: {
  handleOnClick: SuspendableHeaderProps["handleClickBackButton"]
}) => {
  return (
    <Link
      variant="clear"
      w="full"
      justifyContent="flex-start"
      color="base.content.default"
      onClick={(e) => {
        // Stop propagation and prevent default to avoid any focus issues
        e.stopPropagation()
        e.preventDefault()
        handleOnClick()
      }}
      as="button"
      py="0.375rem"
    >
      <HStack spacing="0.25rem" color="interaction.links.default">
        <BiLeftArrowAlt />
        <Text textStyle="caption-1">Back to parent folder</Text>
      </HStack>
    </Link>
  )
}

export const SearchResultsCount = ({
  resultsCount,
  totalCount,
  searchQuery,
}: {
  resultsCount: number
  totalCount: number
  searchQuery: string
}) => {
  // The picker only loads the first page of search results
  const shown =
    totalCount > resultsCount
      ? `Showing ${resultsCount} of ${totalCount} results`
      : `${resultsCount} result${resultsCount === 1 ? "" : "s"}`

  return (
    <Text textStyle="caption-1" color="base.content.default">
      {shown} with "{searchQuery}" in title
    </Text>
  )
}

export const LoadingHeader = () => {
  return (
    <Text textStyle="caption-2" py="0.375rem" px="0.375rem">
      Searching your website, high and low
    </Text>
  )
}

interface SuspendableHeaderProps {
  isSearchQueryEmpty: boolean
  hasParentInStack: boolean
  handleClickBackButton: () => void
  resourceItemsWithAncestryStack: ResourceItemContent[][] | undefined
  isLoading: boolean
  handleOnClick: ResourceItemProps["handleOnClick"]
  isHomeHighlighted: boolean
}
export const SuspendableHeader = ({
  isSearchQueryEmpty,
  hasParentInStack,
  handleClickBackButton,
  resourceItemsWithAncestryStack,
  handleOnClick,
  isLoading,
  isHomeHighlighted,
}: SuspendableHeaderProps) => {
  if (isLoading) return <LoadingHeader />

  if (isSearchQueryEmpty && hasParentInStack)
    return <BackButtonHeader handleOnClick={handleClickBackButton} />

  if (isSearchQueryEmpty || !resourceItemsWithAncestryStack)
    return (
      <HomeHeader
        handleOnClick={handleOnClick}
        isHighlighted={isHomeHighlighted}
      />
    )

  // The results count sits on the count line above the list instead
  return null
}
