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

interface SelectBlockOptions {
  scrollIntoView?: boolean
}

export const useSelectBlock = () => {
  const { setCurrActiveIdx, setDrawerState } = useEditorDrawerContext()
  const setFlashBlockIndex = useSetAtom(flashBlockIndexAtom)
  const iframeDocument = useAtomValue(previewIframeDocumentAtom)
  const showPreviewBlockHighlight = useShowPreviewBlockHighlight()

  return useCallback(
    (
      index: number,
      drawerState: DrawerState,
      { scrollIntoView = true }: SelectBlockOptions = {},
    ) => {
      setCurrActiveIdx(index)
      setDrawerState(drawerState)
      if (showPreviewBlockHighlight) {
        setFlashBlockIndex(index)
      }
      if (scrollIntoView) {
        getBlockElement(iframeDocument, index)?.scrollIntoView({
          behavior: "smooth",
          block: "center",
        })
      }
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
