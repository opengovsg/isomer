import type { Extensions, JSONContent } from "@tiptap/react"
import { useEditor } from "@tiptap/react"

import { normalizeProseContentForEditor } from "../../utils/normalizeProseContentForEditor"
import { withBaseExtensions } from "./editorExtensions"
import { type BaseEditorProps } from "./types"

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
    extensions: withBaseExtensions(extensions),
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
