import type { ControlProps } from "@jsonforms/core"
import type { EditorEvents, Extensions, JSONContent } from "@tiptap/react"
import CharacterCount from "@tiptap/extension-character-count"
import { TableRow } from "@tiptap/extension-table-row"
import { useEditor } from "@tiptap/react"
import TextDirection from "tiptap-text-direction"

import { BANNER_MAX_CHARACTERS } from "../../components/constants"
import { normalizeProseContentForEditor } from "../../utils/normalizeProseContentForEditor"
import {
  BASE_EXTENSIONS,
  HEADING_TYPE,
  IsomerHeading,
  IsomerTable,
  IsomerTableCell,
  IsomerTableHeader,
  PARAGRAPH_TYPE,
  PROSE_EXTENSIONS,
  TEXT_EDITOR_EXTRA_EXTENSIONS,
} from "./constants"

export interface BaseEditorProps {
  data: ControlProps["data"]
  handleChange: (content: JSONContent | undefined) => void
  onContentError?: (props: EditorEvents["contentError"]) => void
}

const useBaseEditor = ({
  data,
  handleChange,
  onContentError,
  extensions,
}: BaseEditorProps & { extensions: Extensions }) =>
  useEditor({
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    // ProseMirror's contenteditable has no role or name by default.
    editorProps: {
      attributes: {
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": "Rich text editor",
      },
    },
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

export const useTextEditor = (props: BaseEditorProps) =>
  useBaseEditor({
    ...props,
    extensions: TEXT_EDITOR_EXTRA_EXTENSIONS,
  })

export const useCalloutEditor = (props: BaseEditorProps) =>
  useBaseEditor({
    ...props,
    extensions: PROSE_EXTENSIONS,
  })

export const useAccordionEditor = (props: BaseEditorProps) =>
  useBaseEditor({
    ...props,
    extensions: [
      ...PROSE_EXTENSIONS,
      TableRow,
      IsomerTable,
      IsomerTableCell,
      IsomerTableHeader,
    ],
  })

export const useProseEditor = (props: BaseEditorProps) =>
  useBaseEditor({
    ...props,
    extensions: [...PROSE_EXTENSIONS, IsomerHeading],
  })

// NOTE: The same for now because no extra extensions
export const useSimpleProseEditor = (props: BaseEditorProps) =>
  useBaseEditor({
    ...props,
    extensions: [CharacterCount.configure({ limit: BANNER_MAX_CHARACTERS })],
  })
