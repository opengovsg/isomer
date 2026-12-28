import type { IsomerSchema } from "@opengovsg/isomer-components"
import type { BlockHighlightRect } from "~/features/editing-experience/utils/getBlockElement"
import { useEffect, useState } from "react"
import { BLOCK_TO_META } from "~/components/PageEditor/constants"
import {
  getBlockElements,
  getBlockHighlightRect,
} from "~/features/editing-experience/utils/getBlockElement"

interface UseBlockHighlightParams {
  iframeDocument: Document | null
  hoveredBlockIndex: number | null
  content: IsomerSchema["content"]
}

interface UseBlockHighlightReturn {
  rect: BlockHighlightRect | null
  label: string | undefined
}

export const useBlockHighlight = ({
  iframeDocument,
  hoveredBlockIndex,
  content,
}: UseBlockHighlightParams): UseBlockHighlightReturn => {
  const [rect, setRect] = useState<BlockHighlightRect | null>(null)

  useEffect(() => {
    if (hoveredBlockIndex === null || !iframeDocument) {
      setRect(null)
      return
    }

    const blockEls = getBlockElements(iframeDocument, hoveredBlockIndex)

    if (blockEls.length === 0) {
      setRect(null)
      return
    }

    const updateRect = () => {
      setRect(getBlockHighlightRect(iframeDocument, hoveredBlockIndex) ?? null)
    }

    updateRect()

    const resizeObserver = new ResizeObserver(updateRect)
    for (const el of blockEls) {
      resizeObserver.observe(el)
    }

    return () => {
      resizeObserver.disconnect()
    }
  }, [hoveredBlockIndex, iframeDocument, content])

  const block =
    hoveredBlockIndex !== null ? content[hoveredBlockIndex] : undefined

  const label = block ? BLOCK_TO_META[block.type].label : undefined

  return { rect, label }
}
