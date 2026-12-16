import type { SingleCardWithImageProps } from "~/interfaces/complex/InfoCards/InfoCards"
import { isExternalUrl } from "~/utils/isExternalUrl"

import { InfoCardContainer } from "./InfoCardContainer"
import { InfoCardImage } from "./InfoCardImage"
import { InfoCardText } from "./InfoCardText"

export const InfoCardWithImage = ({
  title,
  description,
  imageUrl,
  imageAlt,
  imageFit,
  imageUrlImageAdjustment: imageAdjustment,
  url,
  maxColumns,
  layout,
  site,
  shouldLazyLoad = true,
  isFallback,
  headingLevel,
}: SingleCardWithImageProps): JSX.Element => {
  const isExternalLink = isExternalUrl(url)
  return (
    <InfoCardContainer url={url} site={site} isExternalLink={isExternalLink}>
      <InfoCardImage
        isFallback={isFallback}
        imageFit={imageFit}
        imageUrlImageAdjustment={imageAdjustment}
        imageUrl={imageUrl}
        imageAlt={imageAlt}
        url={url}
        maxColumns={maxColumns}
        site={site}
        layout={layout}
        shouldLazyLoad={shouldLazyLoad}
      />
      <InfoCardText
        title={title}
        description={description}
        url={url}
        isExternalLink={isExternalLink}
        headingLevel={headingLevel}
      />
    </InfoCardContainer>
  )
}
