import { PROSE_EDITOR_EXTENSIONS } from "./editorExtensions"
import { type BaseEditorProps } from "./types"
import { useBaseEditor } from "./useBaseEditor"

export const useProseEditor = (props: BaseEditorProps) =>
  useBaseEditor({
    ...props,
    extensions: PROSE_EDITOR_EXTENSIONS,
  })
