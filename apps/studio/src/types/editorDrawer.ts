interface RootDrawerState {
  state: "root"
}

interface RawJsonEditorModeDrawerState {
  state: "rawJsonEditor"
}

interface AddNewBlockState {
  state: "addBlock"
  // Index in `content` where the new block is spliced. Omitted means append.
  insertAt?: number
  // Picker subtitle for an in-list insert, e.g. "Adds after Image block".
  insertCaption?: string
}

interface NativeEditorState {
  state: "nativeEditor"
}

interface ComplexEditorState {
  state: "complexEditor"
}

interface MetadataEditorState {
  state: "metadataEditor"
}

interface HeroEditorState {
  state: "heroEditor"
}

interface DatabaseEditorState {
  state: "databaseEditor"
}

export interface CollectionEditorState {
  state: "collectionEditor"
  type: "display" | "filter"
}

interface SiderailOrderingEditorState {
  state: "siderailOrderingEditor"
}

interface HistoryDrawerState {
  state: "history"
}

export type DrawerState =
  | RootDrawerState
  | RawJsonEditorModeDrawerState
  | AddNewBlockState
  | NativeEditorState
  | ComplexEditorState
  | MetadataEditorState
  | DatabaseEditorState
  | HeroEditorState
  | CollectionEditorState
  | SiderailOrderingEditorState
  | HistoryDrawerState
