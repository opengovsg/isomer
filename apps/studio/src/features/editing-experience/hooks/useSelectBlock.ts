import { useAtomValue, useSetAtom } from "jotai"
import { useCallback } from "react"
import { useEditorDrawerContext } from "~/contexts/useEditorDrawerContext"
import {
  flashBlockIndexAtom,
  previewIframeDocumentAtom,
} from "~/features/editing-experience/atoms"
import { useShowPreviewBlockHighlight } from "~/features/editing-experience/hooks/useShowPreviewBlockHighlight"
import { getBlockElement } from "~/features/editing-experience/utils/getBlockElement"
import { type DrawerState } from "~/types/editorDrawer"

// Marks a block as active, switches the drawer to its editor, and scrolls
// the preview to it — the combination every "click a block" handler needs.
export const useSelectBlock = () => {
  const { setCurrActiveIdx, setDrawerState } = useEditorDrawerContext()
  const setFlashBlockIndex = useSetAtom(flashBlockIndexAtom)
  const iframeDocument = useAtomValue(previewIframeDocumentAtom)
  const showPreviewBlockHighlight = useShowPreviewBlockHighlight()

  return useCallback(
    (index: number, drawerState: DrawerState) => {
      setCurrActiveIdx(index)
      setDrawerState(drawerState)
      if (showPreviewBlockHighlight) {
        setFlashBlockIndex(index)
      }
      getBlockElement(iframeDocument, index)?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      })
    },
    [
      setCurrActiveIdx,
      setDrawerState,
      setFlashBlockIndex,
      iframeDocument,
      showPreviewBlockHighlight,
    ],
  )
}
