import type { ControlProps } from "@jsonforms/core"
import type { EditorEvents, Extensions, JSONContent } from "@tiptap/react"
import { useEditor } from "@tiptap/react"
import TextDirection from "tiptap-text-direction"

import { normalizeProseContentForEditor } from "../../utils/normalizeProseContentForEditor"
import { BASE_EXTENSIONS, HEADING_TYPE, PARAGRAPH_TYPE } from "./constants"

export interface BaseEditorProps {
  data: ControlProps["data"]
  handleChange: (content: JSONContent | undefined) => void
  onContentError?: (props: EditorEvents["contentError"]) => void
}

export const useBaseEditor = ({
  data,
  handleChange,
  onContentError,
  extensions,
}: BaseEditorProps & { extensions: Extensions }) =>
  useEditor({
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    enableContentCheck: true,
    extensions: [
      ...BASE_EXTENSIONS,
      ...extensions,
      TextDirection.configure({
        types: [HEADING_TYPE, PARAGRAPH_TYPE],
      }),
    ],
    // oxlint-disable-next-line @typescript-eslint/no-unsafe-assignment
    content: normalizeProseContentForEditor(data),
    onContentError: (props) => {
      props.editor.commands.setContent(
        normalizeProseContentForEditor({
          type: "prose",
          content: [],
        }) as JSONContent,
      )
      onContentError?.(props)
    },
    onUpdate: (e) => {
      const jsonContent = e.editor.getJSON()
      handleChange(jsonContent)
    },
  })

export type BaseEditorType = ReturnType<typeof useBaseEditor>
