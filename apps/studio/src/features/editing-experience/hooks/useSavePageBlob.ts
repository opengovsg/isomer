import type {
  IsomerComponent,
  IsomerSchema,
} from "@opengovsg/isomer-components"
import type { ModifiedAsset } from "~/types/assets"
import { useToast } from "@opengovsg/design-system-react"
import { cloneDeep } from "lodash-es"
import { useCallback, useMemo, useRef } from "react"
import { BRIEF_TOAST_SETTINGS } from "~/constants/toast"
import { useEditorDrawerContext } from "~/contexts/useEditorDrawerContext"
import { useUploadAssetMutation } from "~/hooks/useUploadAssetMutation"
import { captureSiteEvent } from "~/lib/posthogCapture"
import { trpc } from "~/utils/trpc"
import { ResourceType } from "~prisma/generated/generatedEnums"

import { CHANGES_SAVED_PLEASE_PUBLISH_MESSAGE } from "../components/constants"
import { uploadModifiedAssets } from "../components/utils"

const DEFAULT_ERROR_TOAST_TITLE = "Failed to save changes"

export interface SavePageBlobOptions {
  pageId: number
  siteId: number
  /** When omitted, uses `type` from editor drawer context. */
  resourceType?: ResourceType
  successToastTitle?: string | (() => string) | (() => string | undefined)
  errorToastTitle?: string
}

export interface SavePageBlobParams {
  pageState: IsomerSchema
  /**
   * Runs after the API save succeeds and before `setSavedPageState` /
   * optional preview sync. Use for drawer resets that must precede state
   * commits (delete-block flows).
   */
  onBeforeCommit?: () => void
  /** Runs after saved (and preview) state are committed. */
  onAfterCommit?: () => void
  /** Default `true`. Set `false` to only commit saved page state. */
  syncPreviewPageState?: boolean
}

export interface SavePageBlobWithAssetUploadParams {
  previewPageState: IsomerSchema
  setPreviewPageState: (pageState: IsomerSchema) => void
  modifiedAssets: ModifiedAsset[]
  setModifiedAssets: (assets: ModifiedAsset[]) => void
  uploadBlockIdx: number
  onBeforeCommit?: () => void
  onAfterCommit?: () => void
}

export function useSavePageBlob({
  pageId,
  siteId,
  resourceType: resourceTypeOverride,
  successToastTitle = CHANGES_SAVED_PLEASE_PUBLISH_MESSAGE,
  errorToastTitle = DEFAULT_ERROR_TOAST_TITLE,
}: SavePageBlobOptions) {
  const toast = useToast()
  const utils = trpc.useUtils()
  const { type, setSavedPageState, setPreviewPageState } =
    useEditorDrawerContext()
  const resourceType = resourceTypeOverride ?? type

  const successToastTitleRef = useRef(successToastTitle)
  successToastTitleRef.current = successToastTitle

  const { mutateAsync: updatePageBlob, isPending: isSavingPage } =
    trpc.page.updatePageBlob.useMutation()

  const resolveSuccessTitle = useCallback(() => {
    const title = successToastTitleRef.current
    return typeof title === "function" ? title() : title
  }, [])

  const invalidateAfterSave = useCallback(async () => {
    await utils.page.readPageAndBlob.invalidate({ pageId, siteId })
    await utils.page.readPage.invalidate({ pageId, siteId })
    if (resourceType === ResourceType.CollectionPage) {
      void utils.collection.countFilterUsage.invalidate()
    }
  }, [
    pageId,
    resourceType,
    siteId,
    utils.collection.countFilterUsage,
    utils.page,
  ])

  const commitPageState = useCallback(
    (
      pageState: IsomerSchema,
      {
        onBeforeCommit,
        onAfterCommit,
        syncPreviewPageState = true,
      }: Pick<
        SavePageBlobParams,
        "onBeforeCommit" | "onAfterCommit" | "syncPreviewPageState"
      >,
    ) => {
      onBeforeCommit?.()
      setSavedPageState(pageState)
      if (syncPreviewPageState) {
        setPreviewPageState(pageState)
      }
      onAfterCommit?.()
    },
    [setPreviewPageState, setSavedPageState],
  )

  const savePageBlob = useCallback(
    async ({
      pageState,
      onBeforeCommit,
      onAfterCommit,
      syncPreviewPageState,
    }: SavePageBlobParams): Promise<boolean> => {
      try {
        await updatePageBlob({
          pageId,
          siteId,
          content: JSON.stringify(pageState),
        })
        captureSiteEvent("page_changes_saved", siteId)
        await invalidateAfterSave()
        const title = resolveSuccessTitle()
        if (title) {
          toast({
            status: "success",
            title,
            ...BRIEF_TOAST_SETTINGS,
          })
        }
        commitPageState(pageState, {
          onBeforeCommit,
          onAfterCommit,
          syncPreviewPageState,
        })
        return true
      } catch (error) {
        toast({
          title: errorToastTitle,
          description: error instanceof Error ? error.message : undefined,
          status: "error",
          ...BRIEF_TOAST_SETTINGS,
        })
        return false
      }
    },
    [
      commitPageState,
      errorToastTitle,
      invalidateAfterSave,
      pageId,
      resolveSuccessTitle,
      siteId,
      toast,
      updatePageBlob,
    ],
  )

  return {
    savePageBlob,
    isSavingPage,
    isSaving: isSavingPage,
  }
}

export function useSavePageBlobWithAssetUpload(options: SavePageBlobOptions) {
  const toast = useToast()
  const { savePageBlob, isSavingPage } = useSavePageBlob(options)
  const { pageId, siteId } = options

  const { mutateAsync: uploadAsset, isPending: isUploadingAsset } =
    useUploadAssetMutation({
      siteId,
      target: { resourceId: String(pageId) },
    })

  const savePageBlobWithAssetUpload = useCallback(
    async ({
      previewPageState,
      setPreviewPageState: setPreview,
      modifiedAssets,
      setModifiedAssets,
      uploadBlockIdx,
      onBeforeCommit,
      onAfterCommit,
    }: SavePageBlobWithAssetUploadParams): Promise<boolean> => {
      let newPageState = previewPageState

      if (modifiedAssets.length > 0) {
        const updatedBlocks = Array.from(previewPageState.content)
        const newBlock = cloneDeep(updatedBlocks[uploadBlockIdx])

        if (!newBlock) {
          return false
        }

        const isUploadingSuccessful = await uploadModifiedAssets({
          block: newBlock,
          modifiedAssets,
          uploadAsset,
          onSuccess: (block: IsomerComponent) => {
            updatedBlocks[uploadBlockIdx] = block
            newPageState = {
              ...previewPageState,
              content: updatedBlocks,
            }
          },
          onError: (failedUploads: ModifiedAsset[]) => {
            const failedUploadsCount = failedUploads.length
            const totalUploadsCount = modifiedAssets.length

            toast({
              title: "Error uploading files/images",
              description: `An error occurred while uploading ${failedUploadsCount}/${totalUploadsCount} files/images. Please try again later.`,
              status: "error",
              ...BRIEF_TOAST_SETTINGS,
            })

            setModifiedAssets(failedUploads)
            setPreview(newPageState)
          },
        })

        if (!isUploadingSuccessful) {
          return false
        }
      }

      return savePageBlob({
        pageState: newPageState,
        onBeforeCommit,
        onAfterCommit: () => {
          setModifiedAssets([])
          onAfterCommit?.()
        },
      })
    },
    [savePageBlob, toast, uploadAsset],
  )

  const isSaving = useMemo(
    () => isSavingPage || isUploadingAsset,
    [isSavingPage, isUploadingAsset],
  )

  return {
    savePageBlob,
    savePageBlobWithAssetUpload,
    isSavingPage,
    isUploadingAsset,
    isSaving,
  }
}
