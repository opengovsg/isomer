import { SIMPLE_PROSE_EDITOR_EXTENSIONS } from "./editorExtensions"
import { type BaseEditorProps } from "./types"
import { useBaseEditor } from "./useBaseEditor"

// NOTE: The same for now because no extra extensions
export const useSimpleProseEditor = (props: BaseEditorProps) =>
  useBaseEditor({
    ...props,
    extensions: SIMPLE_PROSE_EDITOR_EXTENSIONS,
  })
