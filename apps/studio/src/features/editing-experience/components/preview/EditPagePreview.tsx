import type { IsomerSchema } from "@opengovsg/isomer-components"
import type { IframeCallbackFnProps } from "~/types/dom"
import { Box, useDisclosure } from "@chakra-ui/react"
import { HERO_STYLE } from "@opengovsg/isomer-components"
import { useAtom } from "jotai"
import { merge } from "lodash-es"
import { useCallback, useState } from "react"
import { createPortal } from "react-dom"
import { useEditorDrawerContext } from "~/contexts/useEditorDrawerContext"
import {
  flashBlockIndexAtom,
  hoveredBlockIndexAtom,
  previewIframeDocumentAtom,
} from "~/features/editing-experience/atoms"
import { useBlockFlashHighlight } from "~/features/editing-experience/hooks/useBlockFlashHighlight"
import { useBlockHighlight } from "~/features/editing-experience/hooks/useBlockHighlight"
import { usePreviewHoverDetection } from "~/features/editing-experience/hooks/usePreviewHoverDetection"
import { useSelectBlock } from "~/features/editing-experience/hooks/useSelectBlock"
import { useShowPreviewBlockHighlight } from "~/features/editing-experience/hooks/useShowPreviewBlockHighlight"
import { getDrawerStateForBlock } from "~/features/editing-experience/utils/getDrawerStateForBlock"
import {
  decideDiscardSwitch,
  decidePreviewEdit,
  isPreviewBlockEditable,
} from "~/features/editing-experience/utils/previewBlockSwitch"
import { withSuspense } from "~/hocs/withSuspense"
import { trpc } from "~/utils/trpc"

import { DiscardChangesModal } from "../DiscardChangesModal"
import { BlockHighlightOverlay } from "./BlockHighlightOverlay"
import { CarouselPreviewNotice } from "./CarouselPreviewNotice"
import { LoadingPreview } from "./LoadingPreview"
import PreviewWithCustomSitemap from "./PreviewWithCustomSitemap"
import { ViewportContainer } from "./ViewportContainer"
import { useViewport } from "./ViewportProvider"

interface PendingBlockSelection {
  block: IsomerSchema["content"][number]
  index: number
}

const LoadingState = (): JSX.Element => {
  return (
    <Box bg="base.canvas.backdrop" height="100%" flexDirection="column">
      <Box
        px="2rem"
        pb="2rem"
        pt="1rem"
        overflowX="auto"
        height="100%"
        width="100%"
      >
        <LoadingPreview />
      </Box>
    </Box>
  )
}

const SuspendableEditPagePreview = (): JSX.Element => {
  const {
    previewPageState,
    setPreviewPageState,
    savedPageState,
    currActiveIdx,
    drawerState,
    setDrawerState,
    addedBlockIndex,
    setAddedBlockIndex,
    pageId,
    updatedAt,
    siteId,
    permalink,
    title,
  } = useEditorDrawerContext()
  const [hoveredBlockIndex, setHoveredBlockIndex] = useAtom(
    hoveredBlockIndexAtom,
  )
  const [flashBlockIndex, setFlashBlockIndex] = useAtom(flashBlockIndexAtom)
  const [iframeDocument, setIframeDocument] = useAtom(previewIframeDocumentAtom)

  const {
    isOpen: isDiscardChangesModalOpen,
    onOpen: onDiscardChangesModalOpen,
    onClose: onDiscardChangesModalClose,
  } = useDisclosure()
  const [pendingBlockSelection, setPendingBlockSelection] =
    useState<PendingBlockSelection | null>(null)
  const { viewport } = useViewport()
  const showPreviewBlockHighlight = useShowPreviewBlockHighlight()

  const showCarouselNotice =
    viewport !== "fullscreen" &&
    previewPageState.content.some(
      (block) =>
        block.type === "hero" && block.variant === HERO_STYLE.carousel.key,
    )

  const [siteMap] = trpc.site.getLocalisedSitemap.useSuspenseQuery({
    siteId,
    resourceId: pageId,
  })

  const handleIframeMount = useCallback(
    ({ document }: IframeCallbackFnProps) => {
      setIframeDocument(document ?? null)
      return () => {
        setHoveredBlockIndex(null)
        setFlashBlockIndex(null)
        setIframeDocument(null)
      }
    },
    [setHoveredBlockIndex, setFlashBlockIndex, setIframeDocument],
  )

  usePreviewHoverDetection(
    iframeDocument,
    setHoveredBlockIndex,
    showPreviewBlockHighlight,
  )

  const { rect: highlightRect, label: highlightLabel } = useBlockHighlight({
    iframeDocument,
    hoveredBlockIndex,
    content: previewPageState.content,
  })

  const selectBlock = useSelectBlock()

  const handleEditClick = useCallback(() => {
    const action = decidePreviewEdit({
      hoveredBlockIndex,
      previewPageState,
      savedPageState,
      currActiveIdx,
      drawerState,
      addedBlockIndex,
    })
    if (action.type === "ignore") return
    if (action.type === "confirm") {
      setPendingBlockSelection({ block: action.block, index: action.index })
      onDiscardChangesModalOpen()
      return
    }

    if (action.pageState !== previewPageState) {
      // Unmount the open editor before the content array shrinks. The prose
      // and complex editors read currActiveIdx during render.
      setDrawerState({ state: "root" })
      setPreviewPageState(action.pageState)
    }
    if (action.clearAddedBlock) setAddedBlockIndex(null)
    selectBlock(action.index, getDrawerStateForBlock(action.block), {
      scrollIntoView: false,
    })
  }, [
    hoveredBlockIndex,
    previewPageState,
    savedPageState,
    currActiveIdx,
    drawerState,
    addedBlockIndex,
    selectBlock,
    onDiscardChangesModalOpen,
    setDrawerState,
    setPreviewPageState,
    setAddedBlockIndex,
  ])

  const handleDiscardChangesModalClose = useCallback(() => {
    setPendingBlockSelection(null)
    onDiscardChangesModalClose()
  }, [onDiscardChangesModalClose])

  const handleDiscardChanges = useCallback(() => {
    onDiscardChangesModalClose()
    if (!pendingBlockSelection) return

    const result = decideDiscardSwitch({
      pendingBlock: pendingBlockSelection.block,
      pendingIndex: pendingBlockSelection.index,
      savedPageState,
      addedBlockIndex,
    })

    if (result.clearAddedBlock) {
      setDrawerState({ state: "root" })
    }
    setPreviewPageState(result.pageState)
    if (result.clearAddedBlock) setAddedBlockIndex(null)
    if (result.selection) {
      selectBlock(
        result.selection.index,
        getDrawerStateForBlock(result.selection.block),
        { scrollIntoView: false },
      )
    }
    setPendingBlockSelection(null)
  }, [
    pendingBlockSelection,
    savedPageState,
    addedBlockIndex,
    setDrawerState,
    setPreviewPageState,
    setAddedBlockIndex,
    onDiscardChangesModalClose,
    selectBlock,
  ])

  const { rect: flashRect, label: flashLabel } = useBlockHighlight({
    iframeDocument,
    hoveredBlockIndex: flashBlockIndex,
    content: previewPageState.content,
  })

  const handleFlashEnd = useCallback(
    () => setFlashBlockIndex(null),
    [setFlashBlockIndex],
  )

  const { isFading: isFlashFading } = useBlockFlashHighlight({
    flashBlockIndex,
    onFlashEnd: handleFlashEnd,
  })

  return (
    <>
      <ViewportContainer
        siteId={siteId}
        callback={handleIframeMount}
        banner={showCarouselNotice ? <CarouselPreviewNotice /> : null}
      >
        <PreviewWithCustomSitemap
          {...merge(previewPageState, { page: { title } })}
          siteId={siteId}
          permalink={permalink}
          lastModified={updatedAt.toISOString()}
          version="0.1.0"
          siteMap={siteMap}
        />
        {/* Use a positioned overlay rather than styling the block directly —
        a background colour would paint behind the block's own content
        (invisible over opaque images/video), and an outline drawn on the
        block itself can only sit inside or across its edge, overlapping
        its content either way. */}
        {showPreviewBlockHighlight &&
          iframeDocument &&
          highlightRect &&
          createPortal(
            <BlockHighlightOverlay
              {...highlightRect}
              label={highlightLabel}
              onEditClick={
                isPreviewBlockEditable(
                  previewPageState.content,
                  hoveredBlockIndex,
                )
                  ? handleEditClick
                  : undefined
              }
            />,
            iframeDocument.body,
          )}
        {/* Deliberately rendered even when it overlaps the hover overlay above
        (e.g. clicking a block you're already hovering) — the flash's hold/fade
        timer starts at click time regardless of render state, so gating this
        on hover would let the timer run out before the block stops being
        hovered, cutting the flash short or skipping it entirely. Overlapping
        the identical hover overlay is visually a no-op. */}
        {showPreviewBlockHighlight &&
          iframeDocument &&
          flashRect &&
          createPortal(
            <BlockHighlightOverlay
              {...flashRect}
              label={flashLabel}
              isFading={isFlashFading}
            />,
            iframeDocument.body,
          )}
      </ViewportContainer>
      {/* Outside the preview iframe: Chakra portals into ownerDocument.body,
          and the iframe only loads site CSS, so the dialog would be unstyled.
          Do not restore focus or lock scroll into the iframe — that focuses
          "Skip to main content" and jumps the preview to the top. */}
      <DiscardChangesModal
        isOpen={isDiscardChangesModalOpen}
        onClose={handleDiscardChangesModalClose}
        onDiscard={handleDiscardChanges}
        returnFocusOnClose={false}
        blockScrollOnMount={false}
        lockFocusAcrossFrames={false}
      />
    </>
  )
}

export const EditPagePreview = withSuspense(
  SuspendableEditPagePreview,
  <LoadingState />,
)
