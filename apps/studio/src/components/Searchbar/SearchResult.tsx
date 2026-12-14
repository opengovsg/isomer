import type { SearchResultResource } from "~/server/modules/resource/resource.types"
import { Box, HStack, Icon, Skeleton, Text, VStack } from "@chakra-ui/react"
import { HighlightedText } from "~/components/HighlightedText"
import { formatDate } from "~/utils/formatDate"
import { getLinkToResource } from "~/utils/resource"
import { getIcon, isAllowedToHaveLastEditedText } from "~/utils/resources"

export interface SearchResultProps {
  siteId: string
  item: SearchResultResource
  searchTerms?: string[]
  isLoading?: boolean
  isSimplifiedView?: boolean
  shouldHideLastEditedText?: boolean
}

export const SearchResult = ({
  siteId,
  item,
  searchTerms = [],
  isLoading = false,
  isSimplifiedView = false,
  shouldHideLastEditedText = false,
}: SearchResultProps) => {
  const { id, title, type, fullPermalink, lastUpdatedAt } = item
  // Only the resource's own slug is searched, so highlight just the last path segment
  const lastSlashIndex = fullPermalink.lastIndexOf("/")
  const parentPath = fullPermalink.slice(0, lastSlashIndex + 1)
  const slug = fullPermalink.slice(lastSlashIndex + 1)

  const shouldShowLastEditedText: boolean =
    !shouldHideLastEditedText && isAllowedToHaveLastEditedText(type)

  const renderTitleContent = () => {
    if (isLoading) {
      return <Skeleton width="12.5rem" height="1.125rem" variant="pulse" />
    }
    if (isSimplifiedView) {
      return (
        <Text
          textStyle="subhead-2"
          textColor="base.content.default"
          noOfLines={1}
        >
          {title}
        </Text>
      )
    }
    return (
      <Text textStyle="subhead-2" textColor="base.content.default">
        <HighlightedText text={title} searchTerms={searchTerms} separator=" " />
      </Text>
    )
  }

  const renderPermalink = () => {
    if (isSimplifiedView) return null

    return (
      <Text textStyle="caption-2" textColor="base.content.medium" noOfLines={1}>
        {isLoading ? (
          <Skeleton width="18rem" height="1.125rem" variant="pulse" />
        ) : (
          <>
            {`/${parentPath}`}
            <HighlightedText
              text={slug}
              searchTerms={searchTerms}
              separator="-"
            />
          </>
        )}
      </Text>
    )
  }

  return (
    <HStack
      py="0.75rem"
      px="0.5rem"
      spacing="0.75rem"
      w="full"
      as="a"
      _hover={{
        background: "interaction.muted.main.hover",
      }}
      _focus={{
        background: "interaction.muted.main.active",
      }}
      href={getLinkToResource({ siteId, type, resourceId: id })}
      borderRadius="0.25rem"
      alignItems="flex-start"
    >
      <Icon
        as={getIcon(type)}
        fill="base.content.medium"
        height="1.25rem" // to align with the text that has a line height of 1.25rem
      />
      <Box display="flex" flexDir="column" gap="0.5rem">
        <VStack alignItems="flex-start" gap="0.25rem">
          <Box
            display="flex"
            rowGap="0.125rem"
            columnGap="0.25rem"
            flexWrap="wrap"
          >
            {renderTitleContent()}
          </Box>
          {renderPermalink()}
        </VStack>
        {!!lastUpdatedAt && shouldShowLastEditedText && (
          <Text textStyle="legal" textColor="interaction.support.placeholder">
            {`Last edited ${formatDate(lastUpdatedAt)}`}
          </Text>
        )}
      </Box>
    </HStack>
  )
}
