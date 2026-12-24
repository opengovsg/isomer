import { useRouter } from "next/router"
import { useEffect } from "react"

import { LEFT_EDITOR_AFTER_EDITING_EVENT } from "../../constants"
import { useFireContentEditSurveyEvent } from "./useFireContentEditSurveyEvent"

export const useLeftEditorSurveyTracker = (): void => {
  const router = useRouter()
  const fireContentEditSurveyEvent = useFireContentEditSurveyEvent()

  useEffect(() => {
    // beforeHistoryChange, not routeChangeStart: the unsaved-changes guard
    // cancels navigation in routeChangeStart, so only this means the user left.
    const handleBeforeHistoryChange = () => {
      fireContentEditSurveyEvent(LEFT_EDITOR_AFTER_EDITING_EVENT)
    }

    router.events.on("beforeHistoryChange", handleBeforeHistoryChange)
    return () => {
      router.events.off("beforeHistoryChange", handleBeforeHistoryChange)
    }
  }, [router.events, fireContentEditSurveyEvent])
}
