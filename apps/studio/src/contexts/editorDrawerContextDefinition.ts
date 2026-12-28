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

export interface DrawerContextType extends Pick<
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
  // Page content from before the in-progress add. Discard puts this back so a
  // restored Child pages block keeps its original position, hidden state, and
  // ordering instead of being deleted.
  addedBlockBaseline: IsomerSchema["content"] | null
  setAddedBlockBaseline: Dispatch<
    SetStateAction<IsomerSchema["content"] | null>
  >
}

export const editorDrawerContext = createContext<DrawerContextType | null>(null)
