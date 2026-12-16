import type { IsomerComponent } from "@opengovsg/isomer-components"
import type { RequireAllOrNone } from "type-fest"
import { chakra, Flex, Icon, Stack, Text, VStack } from "@chakra-ui/react"
import { Button, TouchableTooltip } from "@opengovsg/design-system-react"
import { useMemo } from "react"
import { useEditorDrawerContext } from "~/contexts/useEditorDrawerContext"
import { TYPE_TO_ICON } from "~/features/editing-experience/constants"
import { type DrawerState } from "~/types/editorDrawer"
import { ResourceType } from "~prisma/generated/generatedEnums"

import type { UsageTooltipProps } from "./UsageTooltip"
import {
  ARTICLE_ALLOWED_BLOCKS,
  BLOCK_TO_META,
  CONTENT_ALLOWED_BLOCKS,
  DATABASE_ALLOWED_BLOCKS,
  DEFAULT_BLOCKS,
  HOMEPAGE_ALLOWED_BLOCKS,
  INDEX_ALLOWED_BLOCKS,
} from "./constants"
import { type SectionType } from "./types"
import { UsageTooltip } from "./UsageTooltip"

function Section({ children }: React.PropsWithChildren) {
  return (
    <VStack gap="1rem" alignItems="start" w="full">
      {children}
    </VStack>
  )
}

function SectionTitle({ title }: { title: string }) {
  return (
    <Text textStyle="subhead-2" textColor="base.content.medium">
      {title}
    </Text>
  )
}

function BlockList({ children }: React.PropsWithChildren) {
  return <Stack w="full">{children}</Stack>
}

type BlockItemProps = UsageTooltipProps & {
  onProceed: (sectionType: SectionType) => void
  sectionType: SectionType
} & RequireAllOrNone<{
    isDisabled: boolean
    disabledText: string
  }>

function BlockItem({
  onProceed,
  sectionType,
  isDisabled,
  disabledText,
  ...rest
}: BlockItemProps) {
  const { icon, label, description } = rest

  const button = (
    <chakra.button
      disabled={isDisabled}
      layerStyle="focusRing"
      w="100%"
      borderRadius="6px"
      border="1px solid"
      borderColor="base.divider.medium"
      transitionProperty="common"
      transitionDuration="normal"
      _hover={{
        bg: "interaction.muted.main.hover",
        borderColor: "interaction.main-subtle.hover",
      }}
      bg="white"
      p="0.75rem"
      flexDirection="row"
      display="flex"
      alignItems="start"
      gap="0.75rem"
      onClick={() => onProceed(sectionType)}
      _disabled={{
        bg: "interaction.support.disabled",
        borderColor: "base.divider.medium",
        textColor: "interaction.support.disabled-content",
        cursor: "not-allowed",
        opacity: "75%",
      }}
      data-group
    >
      <Flex
        p="0.5rem"
        bg="interaction.main-subtle.default"
        borderRadius="full"
        _groupDisabled={{
          background: "interaction.neutral-subtle.default",
        }}
      >
        <Icon as={icon} fontSize="1rem" color="base.content.default" />
      </Flex>
      <Stack align="start" gap="0.25rem" textAlign="start">
        <Text textStyle="caption-1">{label}</Text>
        <Text textStyle="caption-2">{description}</Text>
      </Stack>
    </chakra.button>
  )

  if (isDisabled) {
    return <TouchableTooltip label={disabledText}>{button}</TouchableTooltip>
  }

  return <UsageTooltip {...rest}>{button}</UsageTooltip>
}

function indexAfterRemoval(
  insertAt: number,
  removedIndex: number,
  length: number,
) {
  const shifted = insertAt > removedIndex ? insertAt - 1 : insertAt
  return Math.min(Math.max(shifted, 0), length)
}

function placeRestoredChildPages(
  content: readonly IsomerComponent[],
  restored: IsomerComponent,
  oldIndex: number,
  insertAt: number | undefined,
) {
  if (insertAt === undefined) {
    return {
      content: content.map((block) =>
        block.type === "childrenpages" ? restored : block,
      ),
      activeIndex: oldIndex,
    }
  }

  const withoutHidden = content.filter((_, index) => index !== oldIndex)
  const target = indexAfterRemoval(insertAt, oldIndex, withoutHidden.length)
  return {
    content: [
      ...withoutHidden.slice(0, target),
      restored,
      ...withoutHidden.slice(target),
    ],
    activeIndex: target,
  }
}

function ComponentSelector() {
  const {
    setCurrActiveIdx,
    savedPageState,
    drawerState,
    setDrawerState,
    setSavedPageState,
    setPreviewPageState,
    setAddedBlockIndex,
    setAddedBlockBaseline,
    type,
  } = useEditorDrawerContext()

  const onProceed = (sectionType: SectionType) => {
    if (
      sectionType === "childrenpages" &&
      savedPageState.content.some(
        (block) => block.type === "childrenpages" && block.isHidden,
      )
    ) {
      const oldIndex = savedPageState.content.findIndex(
        (block) => block.type === "childrenpages",
      )
      const existing = savedPageState.content[oldIndex]
      if (!existing || existing.type !== "childrenpages") return

      const restored = {
        ...existing,
        isHidden: false,
      } satisfies IsomerComponent
      const insertAt =
        drawerState.state === "addBlock" ? drawerState.insertAt : undefined
      const { content, activeIndex } = placeRestoredChildPages(
        savedPageState.content,
        restored,
        oldIndex,
        insertAt,
      )
      const nextPageState = { ...savedPageState, content }
      setDrawerState({ state: "complexEditor" })
      setAddedBlockBaseline([...savedPageState.content])
      setSavedPageState(nextPageState)
      setCurrActiveIdx(activeIndex)
      setAddedBlockIndex(activeIndex)
      setPreviewPageState(nextPageState)
      return
    }

    // TODO: add new section to page/editor state
    // NOTE: Only paragraph should go to tiptap editor
    // the rest should use json forms
    const nextState: DrawerState["state"] =
      sectionType === "prose" ? "nativeEditor" : "complexEditor"
    const newComponent = DEFAULT_BLOCKS[sectionType] as
      | IsomerComponent
      | undefined

    const insertionIndex =
      drawerState.state === "addBlock" && drawerState.insertAt !== undefined
        ? Math.min(
            Math.max(drawerState.insertAt, 0),
            savedPageState.content.length,
          )
        : savedPageState.content.length
    const updatedBlocks = newComponent
      ? [
          ...savedPageState.content.slice(0, insertionIndex),
          newComponent,
          ...savedPageState.content.slice(insertionIndex),
        ]
      : savedPageState.content
    const nextPageState = {
      ...savedPageState,
      content: updatedBlocks,
    }
    const activeIndex = newComponent
      ? insertionIndex
      : nextPageState.content.length - 1
    setAddedBlockBaseline([...savedPageState.content])
    setSavedPageState(nextPageState)
    setDrawerState({ state: nextState })
    setCurrActiveIdx(activeIndex)
    setAddedBlockIndex(activeIndex)
    setPreviewPageState(nextPageState)
  }

  const availableBlocks = useMemo(() => {
    switch (type) {
      case ResourceType.RootPage:
        return HOMEPAGE_ALLOWED_BLOCKS
      case ResourceType.Page:
        if (savedPageState.layout === "content") {
          return CONTENT_ALLOWED_BLOCKS
        } else if (savedPageState.layout === "article") {
          return ARTICLE_ALLOWED_BLOCKS
        } else if (savedPageState.layout === "database") {
          return DATABASE_ALLOWED_BLOCKS
        }
        throw new Error(`Unsupported page layout: ${savedPageState.layout}`)
      case ResourceType.CollectionPage:
        return ARTICLE_ALLOWED_BLOCKS
      case ResourceType.Collection:
      case ResourceType.CollectionLink:
        return []
      case ResourceType.IndexPage:
        return INDEX_ALLOWED_BLOCKS
      case ResourceType.Folder:
      case ResourceType.FolderMeta:
      case ResourceType.CollectionMeta:
        throw new Error(`Unsupported resource type: ${type}`)
      default:
        const exhaustiveCheck: never = type
        return exhaustiveCheck
    }
  }, [savedPageState.layout, type])

  const insertCaption =
    drawerState.state === "addBlock" ? drawerState.insertCaption : undefined

  return (
    <VStack w="full" h="full" gap="0">
      <Flex
        w="full"
        py="0.75rem"
        px="1.5rem"
        gap="0.75rem"
        alignItems="center"
        justifyContent="space-between"
        borderBottom="1px solid"
        borderColor="base.divider.medium"
        bg="white"
      >
        <VStack alignItems="start" gap="0.25rem">
          <Text textStyle="subhead-1">Add a new block</Text>
          <Text textStyle="caption-2" color="base.content.medium">
            {insertCaption ?? "Click a block to add to the page"}
          </Text>
        </VStack>
        <Button
          size="xs"
          variant="clear"
          onClick={() => {
            setDrawerState({ state: "root" })
          }}
        >
          Cancel
        </Button>
      </Flex>
      <VStack
        px="1.5rem"
        py="1.25rem"
        w="full"
        gap="1.25rem"
        alignItems="start"
        flex={1}
        overflow="auto"
      >
        {availableBlocks.map((section, index) => (
          <Section key={index}>
            <SectionTitle title={section.label} />
            <BlockList>
              {section.types.map((type) => {
                const blockMeta = BLOCK_TO_META[type]
                const isDisabled =
                  type === "childrenpages" &&
                  savedPageState.content.some(
                    (block) =>
                      block.type === "childrenpages" && !block.isHidden,
                  )

                return (
                  <BlockItem
                    key={type}
                    icon={TYPE_TO_ICON[type]}
                    onProceed={onProceed}
                    sectionType={type}
                    isDisabled={!!isDisabled}
                    disabledText="This page already has a child pages block."
                    {...blockMeta}
                  />
                )
              })}
            </BlockList>
          </Section>
        ))}
      </VStack>
    </VStack>
  )
}

export default ComponentSelector
