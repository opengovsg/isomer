import { useOptionalEditorDrawerContext } from "./useOptionalEditorDrawerContext"

export const useEditorDrawerContext = () => {
  const editorDrawerContextValue = useOptionalEditorDrawerContext()

  if (!editorDrawerContextValue) {
    throw new Error(
      "useEditorDrawer must be used within an EditorDrawerContextProvider",
    )
  }

  return editorDrawerContextValue
}
