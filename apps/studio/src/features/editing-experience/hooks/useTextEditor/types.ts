import type { ControlProps } from "@jsonforms/core"
import type { EditorEvents, JSONContent } from "@tiptap/react"

export interface BaseEditorProps {
  data: ControlProps["data"]
  handleChange: (content: JSONContent | undefined) => void
  onContentError?: (props: EditorEvents["contentError"]) => void
}
