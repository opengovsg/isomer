import type {
  IsomerComponent,
  IsomerSchema,
} from "@opengovsg/isomer-components"
import type { ModifiedAsset } from "~/types/assets"
import { useToast } from "@opengovsg/design-system-react"
import { cloneDeep } from "lodash-es"
import { useCallback } from "react"
import { BRIEF_TOAST_SETTINGS } from "~/constants/toast"
import { useEditorDrawerContext } from "~/contexts/useEditorDrawerContext"
import { useUploadAssetMutation } from "~/hooks/useUploadAssetMutation"

import { uploadModifiedAssets } from "../components/utils"

export function useUploadBlockAssets() {
  const toast = useToast()
  const {
    pageId,
    siteId,
    currActiveIdx,
    previewPageState,
    setPreviewPageState,
    modifiedAssets,
    setModifiedAssets,
  } = useEditorDrawerContext()

  const { mutateAsync: uploadAsset, isPending: isUploading } =
    useUploadAssetMutation({
      siteId,
      target: { resourceId: String(pageId) },
    })

  const uploadBlockAssets = useCallback(async (): Promise<
    IsomerSchema | undefined
  > => {
    if (modifiedAssets.length === 0) {
      return previewPageState
    }

    const updatedBlocks = Array.from(previewPageState.content)
    const newBlock = cloneDeep(updatedBlocks[currActiveIdx])

    if (!newBlock) {
      return undefined
    }

    const buildUpdatedPageState = (block: IsomerComponent): IsomerSchema => {
      updatedBlocks[currActiveIdx] = block
      return {
        ...previewPageState,
        content: updatedBlocks,
      }
    }

    let nextPageState: IsomerSchema | undefined

    const isUploadingSuccessful = await uploadModifiedAssets({
      block: newBlock,
      modifiedAssets,
      uploadAsset,
      onSuccess: (block: IsomerComponent) => {
        nextPageState = buildUpdatedPageState(block)
      },
      onError: (failedUploads: ModifiedAsset[]) => {
        toast({
          title: "Error uploading files/images",
          description: `An error occurred while uploading ${failedUploads.length}/${modifiedAssets.length} files/images. Please try again later.`,
          status: "error",
          ...BRIEF_TOAST_SETTINGS,
        })

        // Keep uploads that succeeded on `newBlock` while retaining failed ones for retry.
        setModifiedAssets(failedUploads)
        setPreviewPageState(buildUpdatedPageState(newBlock))
      },
    })

    return isUploadingSuccessful ? nextPageState : undefined
  }, [
    currActiveIdx,
    modifiedAssets,
    previewPageState,
    setModifiedAssets,
    setPreviewPageState,
    toast,
    uploadAsset,
  ])

  return { uploadBlockAssets, isUploading }
}
