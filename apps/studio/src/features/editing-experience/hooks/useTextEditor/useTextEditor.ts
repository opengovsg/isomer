import { TEXT_EDITOR_EXTRA_EXTENSIONS } from "./constants"
import { type BaseEditorProps } from "./baseEditorTypes"
import { useBaseEditor } from "./useBaseEditor"

export const useTextEditor = (props: BaseEditorProps) =>
  useBaseEditor({
    ...props,
    extensions: TEXT_EDITOR_EXTRA_EXTENSIONS,
  })