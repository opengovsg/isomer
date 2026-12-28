import type { IsomerSchema } from "@opengovsg/isomer-components"
import type { DrawerState } from "~/types/editorDrawer"
import { isEqual } from "lodash-es"

const BLOCK_EDITOR_STATES = new Set<DrawerState["state"]>([
  "nativeEditor",
  "complexEditor",
  "heroEditor",
])

export const isBlockEditorOpen = (state: DrawerState["state"]): boolean =>
  BLOCK_EDITOR_STATES.has(state)

export const isPreviewBlockEditable = (
  content: IsomerSchema["content"],
  index: number | null,
): index is number => index !== null && content[index] !== undefined

const removeBlockAt = (page: IsomerSchema, index: number): IsomerSchema => ({
  ...page,
  content: page.content.filter((_, contentIndex) => contentIndex !== index),
})

export const locateRestoredBlockIndex = (
  content: IsomerSchema["content"],
  block: IsomerSchema["content"][number],
  index: number,
): number => {
  const savedAtIndex = content[index]
  if (isEqual(savedAtIndex, block)) return index

  const byValue = content.findIndex((candidate) => isEqual(candidate, block))
  if (byValue !== -1) return byValue

  if (savedAtIndex?.type === block.type) return index

  return -1
}

export type PreviewEditAction =
  | { type: "ignore" }
  | {
      type: "confirm"
      block: IsomerSchema["content"][number]
      index: number
    }
  | {
      type: "open"
      index: number
      block: IsomerSchema["content"][number]
      pageState: IsomerSchema
      clearAddedBlock: boolean
    }

interface DecidePreviewEditParams {
  hoveredBlockIndex: number | null
  previewPageState: IsomerSchema
  savedPageState: IsomerSchema
  currActiveIdx: number
  drawerState: DrawerState
  addedBlockIndex: number | null
}

export const decidePreviewEdit = ({
  hoveredBlockIndex,
  previewPageState,
  savedPageState,
  currActiveIdx,
  drawerState,
  addedBlockIndex,
}: DecidePreviewEditParams): PreviewEditAction => {
  if (!isPreviewBlockEditable(previewPageState.content, hoveredBlockIndex)) {
    return { type: "ignore" }
  }

  const block = previewPageState.content[hoveredBlockIndex]
  if (!block) return { type: "ignore" }
  const index = hoveredBlockIndex

  const hasUnsavedChanges = !isEqual(previewPageState, savedPageState)
  const isAlreadyEditingThisBlock =
    index === currActiveIdx && isBlockEditorOpen(drawerState.state)

  if (hasUnsavedChanges && !isAlreadyEditingThisBlock) {
    return { type: "confirm", block, index }
  }

  const leavingUnconfirmedAdd =
    addedBlockIndex !== null && index !== addedBlockIndex

  if (leavingUnconfirmedAdd) {
    const pageState = removeBlockAt(savedPageState, addedBlockIndex)
    const restoredIndex = locateRestoredBlockIndex(
      pageState.content,
      block,
      index,
    )
    const restoredBlock = pageState.content[restoredIndex]
    if (restoredIndex === -1 || !restoredBlock) {
      return { type: "ignore" }
    }

    return {
      type: "open",
      index: restoredIndex,
      block: restoredBlock,
      pageState,
      clearAddedBlock: true,
    }
  }

  return {
    type: "open",
    index,
    block,
    pageState: previewPageState,
    clearAddedBlock: false,
  }
}

export interface DiscardSwitchResult {
  pageState: IsomerSchema
  clearAddedBlock: boolean
  selection: { index: number; block: IsomerSchema["content"][number] } | null
}

interface DecideDiscardSwitchParams {
  pendingBlock: IsomerSchema["content"][number]
  pendingIndex: number
  savedPageState: IsomerSchema
  addedBlockIndex: number | null
}

export const decideDiscardSwitch = ({
  pendingBlock,
  pendingIndex,
  savedPageState,
  addedBlockIndex,
}: DecideDiscardSwitchParams): DiscardSwitchResult => {
  const shouldRemoveAdded =
    addedBlockIndex !== null && pendingIndex !== addedBlockIndex
  const pageState = shouldRemoveAdded
    ? removeBlockAt(savedPageState, addedBlockIndex)
    : savedPageState
  const index = locateRestoredBlockIndex(
    pageState.content,
    pendingBlock,
    pendingIndex,
  )
  const block = pageState.content[index]

  return {
    pageState,
    clearAddedBlock: shouldRemoveAdded,
    selection: index === -1 || !block ? null : { index, block },
  }
}
