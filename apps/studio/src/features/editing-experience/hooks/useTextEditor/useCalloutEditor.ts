import { CALLOUT_EDITOR_EXTENSIONS } from "./editorExtensions"
import { type BaseEditorProps } from "./types"
import { useBaseEditor } from "./useBaseEditor"

export const useCalloutEditor = (props: BaseEditorProps) =>
  useBaseEditor({
    ...props,
    extensions: CALLOUT_EDITOR_EXTENSIONS,
  })
