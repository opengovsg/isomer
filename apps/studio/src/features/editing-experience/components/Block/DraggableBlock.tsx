import type { IsomerSchema } from "@opengovsg/isomer-components"
import { VStack } from "@chakra-ui/react"
import { Draggable } from "@hello-pangea/dnd"
import { renderComponentPreviewText } from "@opengovsg/isomer-components"
import { BLOCK_TO_META } from "~/components/PageEditor/constants"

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
  const icon = TYPE_TO_ICON[block.type]
  const blockComponentName = BLOCK_TO_META[block.type].label
  const previewText = renderComponentPreviewText({ component: block })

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
              onClick={onClick}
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
