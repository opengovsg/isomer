import type { HeroLargeImageProps } from "~/interfaces/complex/Hero/Hero"
import { getFocalObjectPosition } from "~/utils/getFocalObjectPosition"
import { getHeadingTag } from "~/utils/getHeadingTag"
import { getReferenceLinkHref } from "~/utils/getReferenceLinkHref"

import {
  contentBlockIndexAttr,
  type ContentBlockIndexProps,
} from "../../../../render/contentBlockIndex"
import { ComponentContent } from "../../../internal/customCssClass"
import { LinkButton } from "../../../internal/LinkButton/LinkButton"
import { ImageContainer } from "./ImageContainer"

type HeroLargeImageRenderProps = HeroLargeImageProps & ContentBlockIndexProps

export const HeroLargeImage = ({
  title,
  subtitle,
  buttonLabel,
  buttonUrl,
  secondaryButtonLabel,
  secondaryButtonUrl,
  backgroundUrl,
  backgroundUrlImageAdjustment: imageAdjustment,
  site,
  headingLevel,
  contentBlockIndex,
}: HeroLargeImageRenderProps) => {
  const Tag = getHeadingTag(headingLevel)
  return (
    <section
      className="flex w-full flex-col"
      {...contentBlockIndexAttr(contentBlockIndex)}
    >
      {/* Text and button container */}
      <div
        className={`mx-auto flex w-full flex-col gap-6 px-6 pb-12 pt-10 md:gap-9 lg:pb-16 lg:pt-12 ${ComponentContent}`}
      >
        {/* Text container */}
        <div className="flex flex-col items-center gap-5 text-base-content-strong sm:items-start md:gap-6 md:text-center lg:mx-auto lg:max-w-[66.67%]">
          <Tag className="prose-display-xl w-full text-[2.25rem] leading-[1.2] md:text-[3rem] md:leading-[1.1] xl:text-[3rem] xl:leading-[1.1]">
            {title}
          </Tag>
          {subtitle && (
            <p className="prose-title-lg-regular w-full text-[1.125rem] md:text-[1.5rem]">
              {subtitle}
            </p>
          )}
        </div>
        {/* Button container */}
        {buttonLabel && buttonUrl && (
          <div className="flex flex-wrap items-start justify-start gap-x-5 gap-y-4 md:items-center md:justify-center [&>*]:h-auto">
            <LinkButton
              href={getReferenceLinkHref(
                buttonUrl,
                site.siteMapArray,
                site.assetsBaseUrl,
              )}
              size="lg"
              isWithFocusVisibleHighlight
            >
              {buttonLabel}
            </LinkButton>
            {secondaryButtonLabel && secondaryButtonUrl && (
              <LinkButton
                variant="outline"
                size="lg"
                href={getReferenceLinkHref(
                  secondaryButtonUrl,
                  site.siteMapArray,
                  site.assetsBaseUrl,
                )}
                isWithFocusVisibleHighlight
              >
                {secondaryButtonLabel}
              </LinkButton>
            )}
          </div>
        )}
      </div>
      <ImageContainer
        imageSrc={backgroundUrl}
        imageAlt=""
        assetsBaseUrl={site.assetsBaseUrl}
        // Resolved here, on the server. ImageContainer is client code, so the
        // full object would put `originalKey` in the page HTML.
        objectPosition={getFocalObjectPosition(imageAdjustment)}
      />
    </section>
  )
}
