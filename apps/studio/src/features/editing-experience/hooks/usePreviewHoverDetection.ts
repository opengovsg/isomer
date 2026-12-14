import { CONTENT_BLOCK_INDEX_ATTR } from "@opengovsg/isomer-components"
import { useEffect } from "react"
import { getContentIndexFromElement } from "~/features/editing-experience/utils/getBlockElement"

export const usePreviewHoverDetection = (
  iframeDocument: Document | null,
  setHoveredBlockIndex: (index: number | null) => void,
  enabled = true,
): void => {
  useEffect(() => {
    if (!enabled) {
      setHoveredBlockIndex(null)
      return
    }
    if (!iframeDocument) return

    const handleMouseOver = (event: MouseEvent) => {
      const contentIndex = getContentIndexFromElement(
        event.target as Element | null,
      )
      if (contentIndex !== null) setHoveredBlockIndex(contentIndex)
    }

    const handleMouseOut = (event: MouseEvent) => {
      const related = event.relatedTarget as Node | null
      if (related) {
        const fromMarked = (event.target as Element | null)?.closest?.(
          `[${CONTENT_BLOCK_INDEX_ATTR}]`,
        )
        const toIndex = getContentIndexFromElement(related as Element | null)

        if (toIndex !== null) return
        // Moving into the margin gap between sibling blocks (or Prose
        // paragraphs) targets their shared parent — keep the current highlight
        // to avoid flicker.
        if (fromMarked?.parentElement && related === fromMarked.parentElement) {
          return
        }

        // The edit toolbar is portaled outside the content container; treat
        // moving onto it as staying within the hovered block.
        const relatedElement = related as Element | null
        const enteredToolbar = relatedElement?.closest?.(
          "[data-isomer-preview-toolbar]",
        )
        if (enteredToolbar) return
      }

      setHoveredBlockIndex(null)
    }

    iframeDocument.addEventListener("mouseover", handleMouseOver)
    iframeDocument.addEventListener("mouseout", handleMouseOut)

    return () => {
      iframeDocument.removeEventListener("mouseover", handleMouseOver)
      iframeDocument.removeEventListener("mouseout", handleMouseOut)
    }
  }, [iframeDocument, setHoveredBlockIndex, enabled])
}
