import type { IsomerSchema } from "@opengovsg/isomer-components"
import type { Dispatch, PropsWithChildren, SetStateAction } from "react"
import type { ViewportOptions } from "~/features/editing-experience/components/preview/IframeToolbar"
import type { ModifiedAsset } from "~/types/assets"
import type { ResourceType } from "~prisma/generated/generatedEnums"
import { createContext, useCallback, useContext, useState } from "react"
import { flushSync } from "react-dom"
import { type DrawerState } from "~/types/editorDrawer"

// Preview-iframe interaction state: which block is hovered/active in the
// editor, and a reference to the preview iframe's document to act on it.
interface PreviewInteractionState {
  hoveredBlockIndex: number | null
  setHoveredBlockIndex: Dispatch<SetStateAction<number | null>>
  // Block to flash-highlight in the preview after a click-to-scroll — decoupled
  // from `hoveredBlockIndex` since selecting a block can unmount its hover
  // source (e.g. switching drawer state) well before the scroll settles.
  flashBlockIndex: number | null
  setFlashBlockIndex: Dispatch<SetStateAction<number | null>>
  iframeDocument: Document | null
  setIframeDocument: Dispatch<SetStateAction<Document | null>>
  previewViewport: ViewportOptions
  setPreviewViewport: Dispatch<SetStateAction<ViewportOptions>>
}

interface DrawerContextType
  extends
    PreviewInteractionState,
    Pick<
      EditorDrawerProviderProps,
      "type" | "permalink" | "siteId" | "pageId" | "updatedAt" | "title"
    > {
  currActiveIdx: number
  setCurrActiveIdx: (currActiveIdx: number) => void
  drawerState: DrawerState
  setDrawerState: (state: DrawerState) => void
  savedPageState: IsomerSchema
  setSavedPageState: Dispatch<SetStateAction<IsomerSchema>>
  previewPageState: IsomerSchema
  setPreviewPageState: (nextState: SetStateAction<IsomerSchema>) => void
  modifiedAssets: ModifiedAsset[]
  setModifiedAssets: Dispatch<SetStateAction<ModifiedAsset[]>>
  addedBlockIndex: number | null
  setAddedBlockIndex: Dispatch<SetStateAction<number | null>>
}
const EditorDrawerContext = createContext<DrawerContextType | null>(null)

interface EditorDrawerProviderProps extends PropsWithChildren {
  initialPageState: IsomerSchema
  type: ResourceType
  permalink: string
  siteId: number
  pageId: number
  updatedAt: Date
  title: string
}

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
  const [previewViewport, setPreviewViewport] =
    useState<ViewportOptions>("responsive")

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
    <EditorDrawerContext.Provider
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
        previewViewport,
        setPreviewViewport,
        type,
        permalink,
        siteId,
        pageId,
        updatedAt,
        title,
      }}
    >
      {children}
    </EditorDrawerContext.Provider>
  )
}

// Returns null outside a provider. JsonFormsImageControl also mounts in the
// navbar, footer and logo settings forms, which have none.
export const useOptionalEditorDrawerContext = () =>
  useContext(EditorDrawerContext)

export const useEditorDrawerContext = () => {
  const editorDrawerContext = useOptionalEditorDrawerContext()

  if (!editorDrawerContext) {
    throw new Error(
      "useEditorDrawer must be used within an EditorDrawerContextProvider",
    )
  }

  return editorDrawerContext
}
