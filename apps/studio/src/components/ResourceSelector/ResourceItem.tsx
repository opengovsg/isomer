import type { ButtonProps } from "@opengovsg/design-system-react"
import type { ResourceItemContent } from "~/schemas/resource"
import { Icon, Skeleton, Text, Tooltip, VStack } from "@chakra-ui/react"
import { dataAttr } from "@chakra-ui/utils"
import { Button } from "@opengovsg/design-system-react"
import { forwardRef } from "react"
import { getIcon } from "~/utils/resources"

export interface ResourceItemProps {
  item: ResourceItemContent
  // Path from root, without the leading slash, as in "You selected".
  fullPermalink: string
  isDisabled?: boolean
  isHighlighted?: boolean
  handleOnClick?: () => void
  hasAdditionalLeftPadding?: boolean
  isLoading?: boolean
}

// Forwards the ref so the path tooltip can anchor to the row.
const ResourceItemContainer = forwardRef<HTMLButtonElement, ButtonProps>(
  (props, ref) => {
    return (
      <Button
        ref={ref}
        variant="clear"
        w="full"
        justifyContent="flex-start"
        color={"base.content.default"}
        height="fit-content"
        alignItems="flex-start"
        gap="0.25rem"
        {...props}
      />
    )
  },
)

// ponytail: character count, not rendered width; measure the row if paths still overflow.
const MAX_PATH_LENGTH = 60

// Cuts the middle, keeping the first folder, parent and slug:
// /resources/publications/reports/2025/overview -> /resources/…/2025/overview
const shortenPath = (path: string): string => {
  const segments = path.split("/").slice(1)
  if (path.length <= MAX_PATH_LENGTH || segments.length <= 3) {
    return path
  }

  return `/${segments[0]}/…/${segments.slice(-2).join("/")}`
}

export const ResourceItemSkeleton = () => {
  return (
    <ResourceItemContainer isDisabled>
      <VStack alignItems="flex-start" textAlign="left" gap="0.25rem">
        <Skeleton width="12rem" height="1.125rem" variant="pulse" />
        <Skeleton width="18rem" height="1.125rem" variant="pulse" />
      </VStack>
    </ResourceItemContainer>
  )
}

export const ResourceItem = ({
  item,
  fullPermalink,
  isDisabled,
  isHighlighted = false,
  handleOnClick,
  hasAdditionalLeftPadding = false,
}: ResourceItemProps) => {
  const path = `/${fullPermalink}`
  const shortenedPath = shortenPath(path)

  return (
    <Tooltip
      label={path}
      isDisabled={shortenedPath === path}
      // Slugs can be one long unbroken word.
      overflowWrap="anywhere"
    >
      <ResourceItemContainer
        data-selected={dataAttr(isHighlighted)}
        _selected={{
          color: "interaction.main.default",
          bg: "interaction.muted.main.active",
          _hover: {
            color: "interaction.main.default",
            bg: "interaction.muted.main.active",
          },
        }}
        {...(hasAdditionalLeftPadding && { pl: "2.25rem" })}
        onClick={handleOnClick}
        leftIcon={<Icon as={getIcon(item.type)} />}
        isDisabled={isDisabled}
      >
        <VStack alignItems="flex-start" textAlign="left" gap="0.25rem">
          <Text noOfLines={1} textStyle="caption-1">
            {item.title}
          </Text>
          <Text noOfLines={1} textStyle="caption-2">
            {shortenedPath}
          </Text>
        </VStack>
      </ResourceItemContainer>
    </Tooltip>
  )
}
