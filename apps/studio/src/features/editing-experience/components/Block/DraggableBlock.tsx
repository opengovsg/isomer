import type { IsomerSchema } from "@opengovsg/isomer-components"
import { VStack } from "@chakra-ui/react"
import { Draggable } from "@hello-pangea/dnd"
import {
  getComponentSchema,
  renderComponentPreviewText,
} from "@opengovsg/isomer-components"
import { useEffect, useMemo } from "react"
import { PROSE_COMPONENT_NAME } from "~/constants/formBuilder"
import { useEditorDrawerContext } from "~/contexts/useEditorDrawerContext"
import { useIsPreviewBlockHighlightEnabled } from "~/features/editing-experience/hooks/useIsPreviewBlockHighlightEnabled"

import type { BaseBlockProps } from "./BaseBlock"
import { TYPE_TO_ICON } from "../../constants"
import { BaseBlock, BaseBlockDragHandle } from "./BaseBlock"

interface DraggableBlockProps extends Pick<
  BaseBlockProps,
  "invalidProps" | "isHidden"
> {
  block: IsomerSchema["content"][number]
  draggableId: string
  index: number
  onClick: () => void
}

export const DraggableBlock = ({
  block,
  draggableId,
  index,
  onClick,
  invalidProps,
  isHidden,
}: DraggableBlockProps): JSX.Element => {
  const { hoveredBlockIndex, setHoveredBlockIndex } = useEditorDrawerContext()
  const isPreviewBlockHighlightEnabled = useIsPreviewBlockHighlightEnabled()

  useEffect(() => {
    // If this row unmounts while hovered (e.g. clicking it navigates the
    // drawer away, or the block is deleted), no `mouseleave` fires — clear
    // the hover state directly so the preview highlight doesn't get stuck.
    return () => {
      setHoveredBlockIndex((prev) => (prev === index ? null : prev))
    }
  }, [index, setHoveredBlockIndex])

  const icon = TYPE_TO_ICON[block.type]

  const blockComponentName = useMemo(() => {
    // NOTE: Because we use `Type.Ref` for prose,
    // this gets a `$Ref` only and not the concrete values
    return block.type === "prose"
      ? PROSE_COMPONENT_NAME
      : (getComponentSchema({ component: block.type }).title ?? "Unknown")
  }, [block.type])

  const previewText: string = renderComponentPreviewText({
    component: block,
  })

  return (
    <Draggable
      disableInteractiveElementBlocking
      draggableId={draggableId}
      index={index}
    >
      {(provided, snapshot) => {
        const isDragging = snapshot.isDragging || snapshot.isDropAnimating
        return (
          // TODO: Add image per block, extra menu for block
          // according to design
          <VStack
            my="0.25rem"
            w="100%"
            ref={provided.innerRef}
            {...provided.draggableProps}
          >
            <BaseBlock
              isHidden={isHidden}
              isHighlighted={
                isPreviewBlockHighlightEnabled && hoveredBlockIndex === index
              }
              onClick={onClick}
              onMouseEnter={
                isPreviewBlockHighlightEnabled
                  ? () => setHoveredBlockIndex(index)
                  : undefined
              }
              onMouseLeave={
                isPreviewBlockHighlightEnabled
                  ? () => setHoveredBlockIndex(null)
                  : undefined
              }
              dragHandle={
                <BaseBlockDragHandle
                  isDragging={isDragging}
                  {...provided.dragHandleProps}
                />
              }
              label={
                previewText === ""
                  ? `Empty ${blockComponentName.toLowerCase()}`
                  : previewText
              }
              description={blockComponentName}
              icon={icon}
              invalidProps={invalidProps}
            />
          </VStack>
        )
      }}
    </Draggable>
  )
}
