import type { DropResult } from "@hello-pangea/dnd"
import type { IsomerComponent } from "@opengovsg/isomer-components"
import { Box, Flex, Icon, Skeleton, Text, VStack } from "@chakra-ui/react"
import { DragDropContext, Draggable, Droppable } from "@hello-pangea/dnd"
import { Button } from "@opengovsg/design-system-react"
import { isEqual } from "lodash-es"
import { useCallback, useMemo } from "react"
import { BiInfoCircle } from "react-icons/bi"
import { UsageTooltip } from "~/components/PageEditor/UsageTooltip"
import Suspense from "~/components/Suspense"
import { useEditorDrawerContext } from "~/contexts/useEditorDrawerContext"
import { useSavePageBlob } from "~/features/editing-experience/hooks/useSavePageBlob"
import { useQueryParse } from "~/hooks/useQueryParse"
import { getIcon } from "~/utils/resources"
import { trpc } from "~/utils/trpc"
import { ResourceType } from "~prisma/generated/generatedEnums"

import { pageSchema } from "../../schema"
import { BaseBlock, BaseBlockDragHandle } from "../Block/BaseBlock"
import { mergeResourcesWithOrdering } from "../form-builder/renderers/controls/utils/mergeResourcesWithOrdering"
import { DrawerHeader } from "./DrawerHeader"

interface ChildPageItem {
  id: string
  title: string
  permalink: string
  type: ResourceType
}

interface DraggablePageItemProps {
  page: ChildPageItem
  index: number
}

const DraggablePageItem = ({ page, index }: DraggablePageItemProps) => {
  return (
    <Draggable
      draggableId={page.id}
      index={index}
      disableInteractiveElementBlocking
    >
      {(provided, snapshot) => {
        const isDragging = snapshot.isDragging || snapshot.isDropAnimating
        return (
          <Box
            ref={provided.innerRef}
            {...provided.draggableProps}
            w="100%"
            position="relative"
            role="group"
          >
            <BaseBlock
              icon={getIcon(page.type)}
              label={page.title}
              description={page.permalink}
              dragHandle={
                <BaseBlockDragHandle
                  isDragging={isDragging}
                  {...provided.dragHandleProps}
                />
              }
            />
          </Box>
        )
      }}
    </Draggable>
  )
}

interface SiderailOrderingContentProps {
  ordering: string[]
  onOrderingChange: (newOrdering: string[]) => void
}

const SiderailOrderingContent = ({
  ordering,
  onOrderingChange,
}: SiderailOrderingContentProps) => {
  const { pageId, siteId } = useQueryParse(pageSchema)

  const [{ childPages }] = trpc.folder.listChildPages.useSuspenseQuery({
    siteId: String(siteId),
    indexPageId: String(pageId),
  })

  const mappings = useMemo(
    () =>
      new Map(
        childPages.map(({ title, id, type, permalink }) => [
          id,
          { type, title, permalink },
        ]),
      ),
    [childPages],
  )

  const mergedOrdering = useMemo(
    () =>
      mergeResourcesWithOrdering(
        ordering,
        childPages.map(({ id }) => id),
        new Map(childPages.map(({ title, id }) => [id, title])),
      ),
    [ordering, childPages],
  )

  const pages: ChildPageItem[] = useMemo(
    () =>
      mergedOrdering.map((resourceId) => {
        const resource = mappings.get(resourceId)

        return {
          id: resourceId,
          title: resource?.title ?? "Unknown page",
          permalink: `/${resource?.permalink ?? ""}`,
          type: resource?.type ?? ResourceType.Page,
        }
      }),
    [mergedOrdering, mappings],
  )

  const handleDragEnd = useCallback(
    ({ source, destination }: DropResult) => {
      if (!destination) return

      const from = source.index
      const to = destination.index

      if (from === to) return
      if (from >= pages.length || to >= pages.length || from < 0 || to < 0)
        return

      const updatedOrdering = Array.from(mergedOrdering)
      const [movedItem] = updatedOrdering.splice(from, 1)

      if (!movedItem) return

      updatedOrdering.splice(to, 0, movedItem)
      onOrderingChange(updatedOrdering)
    },
    [pages.length, mergedOrdering, onOrderingChange],
  )

  if (pages.length === 0) {
    return (
      <Text textStyle="body-2" color="base.content.medium">
        No child pages found in this folder.
      </Text>
    )
  }

  return (
    <DragDropContext onDragEnd={handleDragEnd}>
      <Droppable droppableId="siderail-pages">
        {(provided) => (
          <VStack
            {...provided.droppableProps}
            ref={provided.innerRef}
            w="100%"
            gap="0.5rem"
          >
            {pages.map((page, index) => (
              <DraggablePageItem key={page.id} page={page} index={index} />
            ))}
            {provided.placeholder}
          </VStack>
        )}
      </Droppable>
    </DragDropContext>
  )
}

export default function SiderailOrderingEditorStateDrawer(): JSX.Element {
  const {
    setDrawerState,
    savedPageState,
    previewPageState,
    setPreviewPageState,
  } = useEditorDrawerContext()

  const { pageId, siteId } = useQueryParse(pageSchema)
  const { savePageBlob, isSavingPage: isPending } = useSavePageBlob({
    pageId,
    siteId,
  })

  const childrenPagesBlockIndex = useMemo(
    () =>
      previewPageState.content.findIndex(
        (block) => block.type === "childrenpages",
      ),
    [previewPageState.content],
  )

  const childrenPagesBlock = useMemo(() => {
    if (childrenPagesBlockIndex === -1) return null
    return previewPageState.content[childrenPagesBlockIndex] as
      | (IsomerComponent & { type: "childrenpages" })
      | undefined
  }, [previewPageState.content, childrenPagesBlockIndex])

  const currentOrdering = useMemo(
    () => childrenPagesBlock?.childrenPagesOrdering ?? [],
    [childrenPagesBlock],
  )

  const handleOrderingChange = useCallback(
    (newOrdering: string[]) => {
      if (childrenPagesBlockIndex === -1) return

      const updatedContent = [...previewPageState.content]
      const updatedBlock = {
        ...updatedContent[childrenPagesBlockIndex],
        childrenPagesOrdering: newOrdering,
      }
      updatedContent[childrenPagesBlockIndex] = updatedBlock as IsomerComponent

      setPreviewPageState({
        ...previewPageState,
        content: updatedContent,
      })
    },
    [childrenPagesBlockIndex, previewPageState, setPreviewPageState],
  )

  const handleSaveChanges = useCallback(() => {
    void savePageBlob({
      pageState: previewPageState,
      onAfterCommit: () => setDrawerState({ state: "root" }),
    })
  }, [previewPageState, savePageBlob, setDrawerState])

  const handleBack = useCallback(() => {
    setPreviewPageState(savedPageState)
    setDrawerState({ state: "root" })
  }, [savedPageState, setDrawerState, setPreviewPageState])

  const hasChanges = !isEqual(previewPageState, savedPageState)

  return (
    <Flex flexDir="column" position="relative" h="100%" w="100%">
      <DrawerHeader
        isDisabled={isPending}
        onBackClick={handleBack}
        label="Reorder siderail"
      />

      <Box px="1.5rem" py="1rem" flex={1} overflow="auto">
        <VStack align="start" gap="1rem" w="100%">
          <Flex
            flexWrap="inherit"
            justify="space-between"
            w="100%"
            alignItems="center"
          >
            <Text textStyle="subhead-1" color="base.content.strong">
              Reorder siderail
            </Text>
            <UsageTooltip
              imageSrc="/assets/tooltip-images/siderail.png"
              icon={BiInfoCircle}
              label="What's a siderail?"
              usageText="A siderail appears on every child page in this folder. It helps visitors navigate to similar pages. Only published pages appear here."
            >
              <Button variant="link" gap="0.25rem">
                <Icon
                  as={BiInfoCircle}
                  color="interaction.main.default"
                  boxSize="1rem"
                />
                <Text textStyle="caption-1" color="interaction.links.default">
                  What's a siderail?
                </Text>
              </Button>
            </UsageTooltip>
          </Flex>

          {childrenPagesBlockIndex === -1 ? (
            <Text textStyle="body-2" color="base.content.medium">
              This page doesn't have a child pages block configured.
            </Text>
          ) : (
            <Suspense fallback={<Skeleton h="10rem" w="100%" />}>
              <SiderailOrderingContent
                ordering={currentOrdering}
                onOrderingChange={handleOrderingChange}
              />
            </Suspense>
          )}
        </VStack>
      </Box>

      <Box bgColor="base.canvas.default" boxShadow="md" py="1.5rem" px="2rem">
        <Button
          w="100%"
          isLoading={isPending}
          isDisabled={!hasChanges}
          onClick={handleSaveChanges}
        >
          Save changes
        </Button>
      </Box>
    </Flex>
  )
}
