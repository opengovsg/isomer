import type { DynamicDataBannerProps } from "~/interfaces"
import { getReferenceLinkHref } from "~/utils/getReferenceLinkHref"

import { RichTextParagraph } from "../../internal/BaseParagraph"
import { DynamicDataBannerClient } from "./DynamicDataBannerClient"

export const DynamicDataBanner = ({
  apiEndpoint,
  title,
  data,
  url,
  label,
  errorMessage,
  site,
}: DynamicDataBannerProps) => {
  return (
    <DynamicDataBannerClient
      apiEndpoint={apiEndpoint}
      title={title}
      data={data}
      url={getReferenceLinkHref(url, site.siteMapArray, site.assetsBaseUrl)}
      label={label}
      errorMessageBaseParagraph={
        <RichTextParagraph
          content={errorMessage}
          siteMapArray={site.siteMapArray}
          assetsBaseUrl={site.assetsBaseUrl}
          className="prose-label-sm-medium [&:not(:first-child)]:mt-0 [&:not(:last-child)]:mb-0"
        />
      }
    />
  )
}
