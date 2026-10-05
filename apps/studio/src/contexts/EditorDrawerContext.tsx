import type { IsomerSchema } from "@opengovsg/isomer-components"
import type { SetStateAction } from "react"
import type { ModifiedAsset } from "~/types/assets"
import { useCallback, useState } from "react"
import { flushSync } from "react-dom"
import { type DrawerState } from "~/types/editorDrawer"

import {
  type EditorDrawerProviderProps,
  editorDrawerContext,
} from "./editorDrawerContextDefinition"

export function EditorDrawerProvider({
  children,
  initialPageState,
  type,
  permalink,
  siteId,
  pageId,
  updatedAt,
  title,
}: EditorDrawerProviderProps) {
  const [drawerState, setDrawerState] = useState<DrawerState>({
    state: "root",
  })
  // Index of the current block being edited
  const [currActiveIdx, setCurrActiveIdx] = useState<number>(-1)
  // Current saved state of page
  const [savedPageState, setSavedPageState] =
    useState<IsomerSchema>(initialPageState)
  // State of the page to render in the preview
  const [previewPageState, _setPreviewPageState] =
    useState<IsomerSchema>(initialPageState)
  // Holding state for images/files that have been modified in the page
  const [modifiedAssets, setModifiedAssets] = useState<ModifiedAsset[]>([])
  const [addedBlockIndex, setAddedBlockIndex] = useState<number | null>(null)
  const [hoveredBlockIndex, setHoveredBlockIndex] = useState<number | null>(
    null,
  )
  const [flashBlockIndex, setFlashBlockIndex] = useState<number | null>(null)
  const [iframeDocument, setIframeDocument] = useState<Document | null>(null)

  const setPreviewPageState = useCallback(
    (previewPageState: SetStateAction<IsomerSchema>) => {
      // NOTE: We need this because our `JSONForms` instance writes to this state
      // which is immediately `setState` here.
      // This causes a skipped render issue, where the earlier update might get skipped
      // and lead to the preview updated without any new content.
      // `flushSync` causes react to flush the callbacks and trigger the updates together
      // which will cause the updates to go through successfully rather than being dropped.
      flushSync(() => {
        _setPreviewPageState(previewPageState)
      })
    },
    [],
  )

  return (
    <editorDrawerContext.Provider
      value={{
        currActiveIdx,
        setCurrActiveIdx,
        drawerState,
        setDrawerState,
        savedPageState,
        setSavedPageState,
        previewPageState,
        setPreviewPageState,
        modifiedAssets,
        setModifiedAssets,
        addedBlockIndex,
        setAddedBlockIndex,
        hoveredBlockIndex,
        setHoveredBlockIndex,
        flashBlockIndex,
        setFlashBlockIndex,
        iframeDocument,
        setIframeDocument,
        type,
        permalink,
        siteId,
        pageId,
        updatedAt,
        title,
      }}
    >
      {children}
    </editorDrawerContext.Provider>
  )
}
