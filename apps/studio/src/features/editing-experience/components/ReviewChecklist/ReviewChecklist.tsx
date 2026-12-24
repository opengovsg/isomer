import type { IconType } from "react-icons"
import type { ReviewItem } from "~/schemas/ai"
import { Box, chakra, Flex, Icon, Text, VStack } from "@chakra-ui/react"
import { IconButton } from "@opengovsg/design-system-react"
import { getComponentSchema } from "@opengovsg/isomer-components"
import { useMemo } from "react"
import {
  BiCheckShield,
  BiFontFamily,
  BiHide,
  BiImage,
  BiImageAdd,
  BiText,
  BiX,
} from "react-icons/bi"
import { useLocalStorage } from "~/hooks/useLocalStorage"
import { reviewItemsSchema } from "~/schemas/ai"

import { getReviewItemsKey } from "./reviewItemsStorage"

interface ChecklistRow {
  icon: IconType
  message: string
  quotes?: string[]
}

const getBlockName = (blockType: string) => {
  try {
    const { title } = getComponentSchema({
      component: blockType as Parameters<
        typeof getComponentSchema
      >[0]["component"],
    }) as { title?: string }
    return title ?? blockType
  } catch {
    return blockType
  }
}

const isType =
  <T extends ReviewItem["type"]>(type: T) =>
  (item: ReviewItem): item is Extract<ReviewItem, { type: T }> =>
    item.type === type

const toRows = (items: ReviewItem[]): ChecklistRow[] => {
  const rows: ChecklistRow[] = []
  const has = (type: ReviewItem["type"]) => items.some(isType(type))

  if (has("pageAsText")) {
    rows.push({
      icon: BiText,
      message:
        "We couldn't lay this out automatically, so we've added your document as plain text.",
    })
  }
  const leftOut = items.filter(isType("leftOut"))
  if (leftOut.length > 0) {
    rows.push({
      icon: BiHide,
      message: "We left this out:",
      quotes: leftOut.map(({ text }) => text),
    })
  }
  const added = items.filter(isType("addedAsText"))
  if (added.length > 0) {
    rows.push({
      icon: BiText,
      message:
        added.length === 1
          ? "We added this paragraph as plain text because it didn't fit anywhere else:"
          : "We added these paragraphs as plain text because they didn't fit anywhere else:",
      quotes: added.map(({ text }) => text),
    })
  }
  const count = items.find(isType("visualsNotAdded"))?.count
  if (count) {
    rows.push({
      icon: BiImageAdd,
      message:
        count === 1
          ? "1 visual wasn't added. Add it from your original document if you need it."
          : `${count} visuals weren't added. Add them from your original document if you need them.`,
    })
  }
  const scannedPages = items.find(isType("scannedPages"))?.pages
  if (scannedPages) {
    rows.push({
      icon: BiImageAdd,
      message: `We couldn't read any text on these pages of your document, so they weren't added: ${scannedPages.join(", ")}. They may be scans.`,
    })
  }
  if (has("undetectedVisuals")) {
    rows.push({
      icon: BiImageAdd,
      message:
        "Your document may have charts or drawings that we can't copy. Check if any are missing.",
    })
  }
  if (has("aiSummary")) {
    rows.push({
      icon: BiCheckShield,
      message: "AI wrote the page summary. Check that it's accurate.",
    })
  }
  if (has("missingSummary")) {
    rows.push({ icon: BiText, message: "Write a summary for this page." })
  }
  const titles = items.filter(isType("aiTitle"))
  if (titles.length > 0) {
    rows.push({
      icon: BiCheckShield,
      message:
        "AI wrote these block titles because your document didn't have one. Check that they fit:",
      quotes: titles.map(({ title }) => title),
    })
  }
  const alts = items.filter(isType("aiAltText"))
  if (alts.length > 0) {
    rows.push({
      icon: BiImage,
      message:
        "AI wrote alt text for these images. Check that it describes them:",
      quotes: alts.map(({ alt }) => alt),
    })
  }
  const blocks = items.filter(isType("blockAsText"))
  if (blocks.length > 0) {
    const names = [
      ...new Set(blocks.map(({ blockType }) => getBlockName(blockType))),
    ]
    rows.push({
      icon: BiText,
      message: `Some content didn't fit the block we tried, so it's plain text instead: ${names.join(", ")}.`,
    })
  }
  const removed = items.find(isType("charactersRemoved"))
  if (removed) {
    rows.push({
      icon: BiFontFamily,
      message: `We removed characters that can't be shown on the page: ${removed.characters}`,
    })
  }
  return rows
}

interface ReviewChecklistProps {
  pageId: number
}

export const ReviewChecklist = ({ pageId }: ReviewChecklistProps) => {
  const [stored, setStored] = useLocalStorage<unknown>(
    getReviewItemsKey(pageId),
  )
  const rows = useMemo(() => {
    const { data } = reviewItemsSchema.safeParse(stored)
    return data ? toRows(data) : []
  }, [stored])
  if (rows.length === 0) return null

  return (
    <Box
      as="section"
      aria-labelledby="review-checklist-title"
      w="100%"
      borderWidth="1px"
      borderColor="interaction.main-subtle.hover"
      borderRadius="0.5rem"
      overflow="hidden"
      flexShrink={0}
      bg="white"
    >
      <Flex
        align="center"
        justify="space-between"
        gap="0.5rem"
        pl="1rem"
        pr="0.5rem"
        py="0.5rem"
        bg="interaction.main-subtle.default"
      >
        <Box>
          <Text
            as="h2"
            id="review-checklist-title"
            textStyle="subhead-1"
            color="base.content.strong"
          >
            Check your page before you publish
          </Text>
          <Text textStyle="caption-2" color="base.content.default">
            We built this page from your document.
          </Text>
        </Box>
        <IconButton
          aria-label="Dismiss checklist"
          variant="clear"
          size="sm"
          icon={<Icon as={BiX} fontSize="1.25rem" />}
          onClick={() => setStored(undefined)}
        />
      </Flex>
      <VStack
        as="ul"
        listStyleType="none"
        align="stretch"
        spacing="1rem"
        p="1rem"
        maxH="20rem"
        overflowY="auto"
        // A scrollable area has to be reachable by keyboard
        tabIndex={0}
        aria-label="Things to check"
      >
        {rows.map(({ icon, message, quotes }) => (
          <Flex as="li" key={message} gap="0.75rem">
            <Icon
              as={icon}
              mt="0.125rem"
              fontSize="1rem"
              color="interaction.main.default"
              aria-hidden
            />
            <Box minW={0}>
              <Text textStyle="body-2" color="base.content.default">
                {message}
              </Text>
              {quotes?.map((quote, index) => (
                <chakra.blockquote
                  key={index}
                  mt="0.5rem"
                  pl="0.75rem"
                  borderLeft="2px solid"
                  borderColor="interaction.main-subtle.hover"
                  textStyle="body-2"
                  color="base.content.medium"
                  overflowWrap="anywhere"
                >
                  {quote}
                </chakra.blockquote>
              ))}
            </Box>
          </Flex>
        ))}
      </VStack>
    </Box>
  )
}
