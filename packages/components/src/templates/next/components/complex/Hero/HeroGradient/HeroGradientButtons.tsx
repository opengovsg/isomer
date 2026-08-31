import type { HeroGradientButtonsProps } from "~/interfaces/complex/Hero/Hero"
import { getHeadingTag } from "~/utils/getHeadingTag"
import { getReferenceLinkHref } from "~/utils/getReferenceLinkHref"

import {
  contentBlockIndexAttr,
  type ContentBlockIndexProps,
} from "../../../../render/contentBlockIndex"
import { ComponentContent } from "../../../internal/customCssClass"
import { ImageClientWithAdjustment } from "../../../internal/ImageClient"
import { LinkButton } from "../../../internal/LinkButton/LinkButton"

export const HeroGradientButtons = ({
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
}: HeroGradientButtonsProps & ContentBlockIndexProps) => {
  const Tag = getHeadingTag(headingLevel)
  return (
    <section
      className="relative flex min-h-[15rem] sm:min-h-[22.5rem] lg:min-h-[31.25rem]"
      {...contentBlockIndexAttr(contentBlockIndex)}
    >
      <div
        className="absolute inset-0 min-h-[15rem] min-w-full overflow-hidden sm:min-h-[22.5rem] lg:min-h-[31.25rem]"
        style={{ contain: "layout" }}
        aria-hidden
      >
        <ImageClientWithAdjustment
          src={backgroundUrl}
          alt=""
          width="100%"
          className="absolute inset-0 h-full w-full object-cover object-center"
          imageAdjustment={imageAdjustment}
          assetsBaseUrl={site.assetsBaseUrl}
          lazyLoading={false} // hero is always above the fold
        />
      </div>
      <div className="relative z-10 w-full content-center bg-black/60 lg:bg-transparent lg:bg-gradient-to-r lg:from-black lg:to-black/25">
        <div
          className={`${ComponentContent} flex flex-row justify-start py-16 text-start text-base-content-inverse`}
        >
          <div className="flex w-full flex-col gap-9 sm:w-3/5 xl:max-w-[50%]">
            <div className="flex flex-col gap-6">
              <Tag className="prose-display-xl break-words text-[2.25rem] leading-[1.2] md:text-[3rem] md:leading-[1.1] xl:text-[3rem] xl:leading-[1.1]">
                {title}
              </Tag>
              {subtitle && (
                <p className="prose-title-lg-regular text-[1.125rem] md:text-[1.5rem]">
                  {subtitle}
                </p>
              )}
            </div>
            {buttonLabel && buttonUrl && (
              <div className="flex flex-wrap justify-start gap-x-5 gap-y-4 [&>*]:h-auto">
                <LinkButton
                  href={getReferenceLinkHref(
                    buttonUrl,
                    site.siteMapArray,
                    site.assetsBaseUrl,
                  )}
                  size="lg"
                  isWithFocusVisibleHighlight
                  className="h-auto"
                >
                  {buttonLabel}
                </LinkButton>
                {secondaryButtonLabel && secondaryButtonUrl && (
                  <LinkButton
                    colorScheme="inverse"
                    variant="outline"
                    size="lg"
                    href={getReferenceLinkHref(
                      secondaryButtonUrl,
                      site.siteMapArray,
                      site.assetsBaseUrl,
                    )}
                    isWithFocusVisibleHighlight
                    className="h-auto"
                  >
                    {secondaryButtonLabel}
                  </LinkButton>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
