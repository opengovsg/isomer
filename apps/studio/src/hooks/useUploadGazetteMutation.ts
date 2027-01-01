import type { z } from "zod"
import type { getPresignedPutUrlSchema } from "~/schemas/gazette"
import { useMutation } from "@tanstack/react-query"
import { performUpload } from "~/lib/storage/client"
import { trpc } from "~/utils/trpc"

type UploadAssetMutationParams = Pick<
  z.infer<typeof getPresignedPutUrlSchema>,
  "siteId" | "resourceId" | "gazetteId"
>

export interface UploadAssetMutationInput {
  file: File
  fileName?: string
  scheduledAt?: Date
  year: number
  category: string
  subcategory: string
  subcategoryId: string
  notificationNumber?: string
}

export interface UploadAssetMutationOutput {
  path: string
}

// NOTE: Separate from `useUploadAssetMutation` because we upload to a
// different bucket with a different file path, via a different tRPC router
export const useUploadGazetteMutation = ({
  siteId,
  resourceId,
  gazetteId,
}: UploadAssetMutationParams) => {
  const { mutateAsync: getPresignedPutUrl } =
    trpc.gazette.getPresignedPutUrl.useMutation()

  return useMutation<UploadAssetMutationOutput, void, UploadAssetMutationInput>(
    {
      mutationFn: async ({ file, fileName, scheduledAt, ...metadata }) => {
        const { fileKey, ...config } = await getPresignedPutUrl({
          siteId,
          resourceId,
          gazetteId,
          fileName: fileName ?? file.name,
          fileSize: file.size,
          ...metadata,
          tags: scheduledAt
            ? [
                {
                  key: "scheduledAt",
                  value: scheduledAt.getTime().toString(),
                },
              ]
            : undefined,
        })
        const path = await performUpload(file, fileKey, config)

        return { path }
      },
      retry: false,
    },
  )
}
