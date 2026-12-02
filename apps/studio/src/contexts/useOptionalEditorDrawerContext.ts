import { useContext } from "react"

import { editorDrawerContext } from "./editorDrawerContext"

// Returns null outside a provider. JsonFormsImageControl also mounts in the
// navbar, footer and logo settings forms, which have none.
export const useOptionalEditorDrawerContext = () =>
  useContext(editorDrawerContext)
