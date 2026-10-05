import type { IsomerSchema } from "@opengovsg/isomer-components"
import type { Dispatch, PropsWithChildren, SetStateAction } from "react"
import type { ModifiedAsset } from "~/types/assets"
import type { ResourceType } from "~prisma/generated/generatedEnums"
import { createContext } from "react"
import { type DrawerState } from "~/types/editorDrawer"

export interface EditorDrawerProviderProps extends PropsWithChildren {
  initialPageState: IsomerSchema
  type: ResourceType
  permalink: string
  siteId: number
  pageId: number
  updatedAt: Date
  title: string
}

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
}

export interface DrawerContextType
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

export const editorDrawerContext = createContext<DrawerContextType | null>(null)
