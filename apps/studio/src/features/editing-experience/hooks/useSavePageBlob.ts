import type { IsomerSchema } from "@opengovsg/isomer-components"
import { useToast } from "@opengovsg/design-system-react"
import { useCallback } from "react"
import { flushSync } from "react-dom"
import { BRIEF_TOAST_SETTINGS } from "~/constants/toast"
import { useEditorDrawerContext } from "~/contexts/useEditorDrawerContext"
import { captureSiteEvent } from "~/lib/posthogCapture"
import { trpc } from "~/utils/trpc"
import { ResourceType } from "~prisma/generated/generatedEnums"

import { CHANGES_SAVED_PLEASE_PUBLISH_MESSAGE } from "../components/constants"

const DEFAULT_ERROR_TOAST_TITLE = "Failed to save changes"

export interface UseSavePageBlobOptions {
  successToastTitle?: string
  errorToastTitle?: string
}

export function useSavePageBlob({
  successToastTitle = CHANGES_SAVED_PLEASE_PUBLISH_MESSAGE,
  errorToastTitle = DEFAULT_ERROR_TOAST_TITLE,
}: UseSavePageBlobOptions = {}) {
  const toast = useToast()
  const utils = trpc.useUtils()
  const {
    pageId,
    siteId,
    type,
    previewPageState,
    setDrawerState,
    setSavedPageState,
    setPreviewPageState,
  } = useEditorDrawerContext()

  const { mutateAsync: updatePageBlob, isPending: isSaving } =
    trpc.page.updatePageBlob.useMutation()

  const savePageBlob = useCallback(
    async (pageState: IsomerSchema): Promise<boolean> => {
      try {
        await updatePageBlob({
          pageId,
          siteId,
          content: JSON.stringify(pageState),
        })
      } catch (error) {
        toast({
          title: errorToastTitle,
          description: error instanceof Error ? error.message : undefined,
          status: "error",
          ...BRIEF_TOAST_SETTINGS,
        })
        return false
      }

      captureSiteEvent("page_changes_saved", siteId)
      void Promise.all([
        utils.page.readPageAndBlob.invalidate({ pageId, siteId }),
        utils.page.readPage.invalidate({ pageId, siteId }),
        ...(type === ResourceType.CollectionPage
          ? [utils.collection.countFilterUsage.invalidate()]
          : []),
      ])
      toast({
        status: "success",
        title: successToastTitle,
        ...BRIEF_TOAST_SETTINGS,
      })

      // Reset drawer before committing page state so FormBuilder / TipTap
      // unmount before an out-of-bounds currActiveIdx (e.g. after delete) renders.
      flushSync(() => setDrawerState({ state: "root" }))
      setSavedPageState(pageState)
      if (pageState !== previewPageState) {
        setPreviewPageState(pageState)
      }
      return true
    },
    [
      errorToastTitle,
      pageId,
      previewPageState,
      setDrawerState,
      setPreviewPageState,
      setSavedPageState,
      siteId,
      successToastTitle,
      toast,
      type,
      updatePageBlob,
      utils,
    ],
  )

  return { savePageBlob, isSaving }
}
