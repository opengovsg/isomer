import { InfopicVariants } from "~/interfaces/complex/Infopic/constants"
import { getHeadingTag } from "~/utils/getHeadingTag"
import { getReferenceLinkHref } from "~/utils/getReferenceLinkHref"

import type { InfopicProps } from "../types"
import {
  contentBlockIndexAttr,
  type ContentBlockIndexProps,
} from "../../../../render/contentBlockIndex"
import { ImageClientWithAdjustment } from "../../../internal/ImageClient"
import { LinkButton } from "../../../internal/LinkButton"
import { infopicStyles } from "../common"

export const BlockInfopic = ({
  id,
  imageSrc,
  title,
  buttonLabel,
  buttonUrl,
  description,
  imageAlt,
  imageSrcImageAdjustment: imageAdjustment,
  isTextOnRight,
  shouldLazyLoad,
  site,
  headingLevel,
  contentBlockIndex,
}: Omit<InfopicProps, "variant"> & ContentBlockIndexProps) => {
  const Tag = getHeadingTag(headingLevel)
  const compoundStyles = infopicStyles({
    isTextOnRight,
    variant: InfopicVariants.Block.value,
    colorScheme: "default",
  })
  const hasLinkButton = !!buttonLabel && !!buttonUrl

  return (
    <section
      id={id}
      className={compoundStyles.container()}
      {...contentBlockIndexAttr(contentBlockIndex)}
    >
      <div className={compoundStyles.content()}>
        <Tag className={compoundStyles.title()}>{title}</Tag>
        <p className={compoundStyles.description()}>{description}</p>
        {hasLinkButton && (
          <div className={compoundStyles.button()}>
            <LinkButton
              href={getReferenceLinkHref(
                buttonUrl,
                site.siteMapArray,
                site.assetsBaseUrl,
              )}
              isWithFocusVisibleHighlight
            >
              {buttonLabel}
            </LinkButton>
          </div>
        )}
      </div>
      <div className={compoundStyles.imageContainer()}>
        <ImageClientWithAdjustment
          src={imageSrc}
          alt={imageAlt || ""}
          width="100%"
          className={compoundStyles.image()}
          assetsBaseUrl={site.assetsBaseUrl}
          lazyLoading={shouldLazyLoad}
          imageAdjustment={imageAdjustment}
        />
      </div>
    </section>
  )
}
