import type { DistributedOmit } from "type-fest"
import { Skeleton } from "@chakra-ui/react"
import { withSuspense } from "~/hocs/withSuspense"
import { trpc } from "~/utils/trpc"

import type { PreviewProps } from "./PreviewWithCustomSitemap"
import PreviewWithCustomSitemap from "./PreviewWithCustomSitemap"

function SuspendablePreview({
  siteId,
  resourceId,
  ...rest
}: DistributedOmit<PreviewProps, "siteMap"> & { resourceId: number }) {
  const [siteMap] = trpc.site.getLocalisedSitemap.useSuspenseQuery({
    siteId,
    resourceId,
  })

  return (
    <PreviewWithCustomSitemap {...rest} siteMap={siteMap} siteId={siteId} />
  )
}

const Preview = withSuspense(
  SuspendablePreview,
  <Skeleton width="100%" height="100%" />,
)
export default Preview
