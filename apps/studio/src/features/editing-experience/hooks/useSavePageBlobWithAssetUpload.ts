import type {
  IsomerComponent,
  IsomerSchema,
} from "@opengovsg/isomer-components"
import type { ModifiedAsset } from "~/types/assets"
import { useToast } from "@opengovsg/design-system-react"
import { cloneDeep } from "lodash-es"
import { useCallback, useMemo } from "react"
import { BRIEF_TOAST_SETTINGS } from "~/constants/toast"
import { useUploadAssetMutation } from "~/hooks/useUploadAssetMutation"

import { uploadModifiedAssets } from "../components/utils"
import { type SavePageBlobOptions, useSavePageBlob } from "./useSavePageBlob"

export interface SavePageBlobWithAssetUploadParams {
  previewPageState: IsomerSchema
  setPreviewPageState: (pageState: IsomerSchema) => void
  modifiedAssets: ModifiedAsset[]
  setModifiedAssets: (assets: ModifiedAsset[]) => void
  uploadBlockIdx: number
  onBeforeCommit?: () => void
  onAfterCommit?: () => void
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
