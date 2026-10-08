import { type BaseEditorProps, useBaseEditor } from "./baseEditor"
import { TEXT_EDITOR_EXTRA_EXTENSIONS } from "./constants"

export type { BaseEditorProps, BaseEditorType } from "./baseEditor"

export const useTextEditor = (props: BaseEditorProps) =>
  useBaseEditor({
    ...props,
    extensions: TEXT_EDITOR_EXTRA_EXTENSIONS,
  })
