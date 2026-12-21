import type { IsomerSchema } from "@opengovsg/isomer-components"
import { schema } from "@opengovsg/isomer-components"
import { isEqual } from "lodash-es"
import { useCallback, useMemo, useState } from "react"
import { useEditorDrawerContext } from "~/contexts/useEditorDrawerContext"
import { useSavePageBlob } from "~/features/editing-experience/hooks/useSavePageBlob"
import { ajv } from "~/utils/ajv"
import { safeJsonParse } from "~/utils/safeJsonParse"

import { RawJsonEditor } from "../RawJsonEditor"

const validateFn = ajv.compile<IsomerSchema>(schema)

export default function RawJsonEditorModeStateDrawer(): JSX.Element {
  const {
    setDrawerState,
    savedPageState,
    setPreviewPageState,
    previewPageState,
  } = useEditorDrawerContext()
  const [pendingChanges, setPendingChanges] = useState(
    JSON.stringify(savedPageState, null, 2),
  )

  const { savePageBlob, isSaving } = useSavePageBlob()

  const handleSaveChanges = useCallback(() => {
    void savePageBlob(previewPageState)
  }, [previewPageState, savePageBlob])

  const handleChange = (data: string) => {
    setPendingChanges(data)
    const parsedPendingChanges = safeJsonParse(data) as unknown

    if (validateFn(parsedPendingChanges)) {
      setPreviewPageState(parsedPendingChanges)
    }
  }

  const isPendingChangesValid = useMemo(() => {
    return validateFn(safeJsonParse(pendingChanges))
  }, [pendingChanges])

  const handleDiscardChanges = () => {
    setPreviewPageState(savedPageState)
    setDrawerState({ state: "root" })
  }

  return (
    <RawJsonEditor
      pendingChanges={pendingChanges}
      isLoading={isSaving}
      isModified={!isEqual(previewPageState, savedPageState)}
      isPendingChangesValid={isPendingChangesValid}
      handleChange={handleChange}
      handleDiscardChanges={handleDiscardChanges}
      handleSaveChanges={handleSaveChanges}
    />
  )
}
