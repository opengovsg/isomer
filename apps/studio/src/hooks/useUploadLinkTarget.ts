import type { UploadLinkTarget } from "~/hooks/useUploadAssetMutation"
import { useRouter } from "next/router"
import { useOptionalSiteWideUploadSource } from "~/contexts/UploadLinkTargetContext"
import { pageOrLinkSchema } from "~/features/editing-experience/schema"

const resourceRouteSchema = pageOrLinkSchema.pick({
  pageId: true,
  linkId: true,
})

// Undefined when nothing names a target; callers must then withhold uploads
export const useUploadLinkTarget = (): UploadLinkTarget | undefined => {
  const source = useOptionalSiteWideUploadSource()
  const { query } = useRouter()

  if (source !== undefined) {
    return { source }
  }

  const route = resourceRouteSchema.safeParse(query)
  const resourceId = route.success
    ? (route.data.pageId ?? route.data.linkId)
    : undefined

  return resourceId === undefined
    ? undefined
    : { resourceId: String(resourceId) }
}
