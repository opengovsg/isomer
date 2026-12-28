interface RootDrawerState {
  state: "root"
}

interface RawJsonEditorModeDrawerState {
  state: "rawJsonEditor"
}

interface AddNewBlockState {
  state: "addBlock"
  insertAt?: number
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
