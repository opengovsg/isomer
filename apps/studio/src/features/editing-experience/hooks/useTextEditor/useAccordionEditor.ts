import { ACCORDION_EDITOR_EXTENSIONS } from "./editorExtensions"
import { type BaseEditorProps } from "./types"
import { useBaseEditor } from "./useBaseEditor"

export const useAccordionEditor = (props: BaseEditorProps) =>
  useBaseEditor({
    ...props,
    extensions: ACCORDION_EDITOR_EXTENSIONS,
  })
