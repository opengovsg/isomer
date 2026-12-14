import type { IsomerSchema } from "@opengovsg/isomer-components"
import { VStack } from "@chakra-ui/react"
import { Draggable } from "@hello-pangea/dnd"
import { renderComponentPreviewText } from "@opengovsg/isomer-components"
import { useAtom } from "jotai"
import { useEffect, useMemo } from "react"
import { hoveredBlockIndexAtom } from "~/features/editing-experience/atoms"
import { useShowPreviewBlockHighlight } from "~/features/editing-experience/hooks/useShowPreviewBlockHighlight"
import { getBlockLabel } from "~/features/editing-experience/utils/getBlockLabel"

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
  const [hoveredBlockIndex, setHoveredBlockIndex] = useAtom(
    hoveredBlockIndexAtom,
  )
  const showPreviewBlockHighlight = useShowPreviewBlockHighlight()

  useEffect(() => {
    // If this row unmounts while hovered (e.g. clicking it navigates the
    // drawer away, or the block is deleted), no `mouseleave` fires — clear
    // the hover state directly so the preview highlight doesn't get stuck.
    return () => {
      setHoveredBlockIndex((prev) => (prev === index ? null : prev))
    }
  }, [index, setHoveredBlockIndex])

  const icon = TYPE_TO_ICON[block.type]

  const blockComponentName = useMemo(() => getBlockLabel(block), [block])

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
                showPreviewBlockHighlight && hoveredBlockIndex === index
              }
              onClick={onClick}
              onMouseEnter={
                showPreviewBlockHighlight
                  ? () => setHoveredBlockIndex(index)
                  : undefined
              }
              onMouseLeave={
                showPreviewBlockHighlight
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
