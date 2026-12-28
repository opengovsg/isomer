import type { HeroBlockProps } from "~/interfaces/complex/Hero/Hero"
import {
  HERO_BLOCK_IMAGE_EDGE,
  HERO_BLOCK_IMAGE_POSITION,
} from "~/interfaces/complex/Hero/constants"
import { tv } from "~/lib/tv"
import { getHeadingTag } from "~/utils/getHeadingTag"
import { getReferenceLinkHref } from "~/utils/getReferenceLinkHref"

import {
  contentBlockIndexAttr,
  type ContentBlockIndexProps,
} from "../../../render/contentBlockIndex"
import { ImageClientWithAdjustment } from "../../internal/ImageClient"
import { LinkButton } from "../../internal/LinkButton/LinkButton"

const HERO_THEME_MAPPINGS = {
  text: {
    default: "text-base-content-inverse",
    inverse: "text-base-content",
  },
  button: {
    default: "inverse",
    inverse: "default",
  },
} as const

const heroBlockStyles = tv({
  slots: {
    section:
      "flex min-h-[15rem] flex-col sm:min-h-[22.5rem] lg:min-h-[31.25rem]",
    textColumn: "flex flex-row px-6 pb-12 pt-11 md:px-10 lg:w-1/2",
    imageColumn:
      "relative h-80 overflow-hidden lg:h-auto lg:max-h-full lg:min-h-[31.25rem] lg:w-1/2",
    image: "absolute inset-0 h-full w-full object-cover object-center",
  },
  variants: {
    theme: {
      default: {},
      inverse: {},
    },
    // Right: copy above image on small screens. Left: image above copy on small
    // screens. Position only affects side-by-side layout from `lg` upward.
    imagePosition: {
      [HERO_BLOCK_IMAGE_POSITION.right]: {
        section: "lg:flex-row",
        textColumn: "lg:justify-end lg:pl-10 lg:pr-16",
      },
      [HERO_BLOCK_IMAGE_POSITION.left]: {
        section: "max-lg:flex-col-reverse lg:flex-row-reverse",
        textColumn: "lg:justify-start lg:pl-16 lg:pr-10",
      },
    },
    imageEdge: {
      straight: {},
      curved: {
        // `cqw` in the clips below is the hero width.
        section: "[container-type:inline-size]",
        // White sits behind the image. The clip lets the text colour show
        // outside the curve.
        imageColumn: "bg-base-canvas",
      },
    },
  },
  compoundVariants: [
    {
      imagePosition: HERO_BLOCK_IMAGE_POSITION.right,
      imageEdge: HERO_BLOCK_IMAGE_EDGE.curved,
      class: {
        // Below `lg` the copy is above, so the arc is the top edge.
        imageColumn:
          "max-lg:[clip-path:circle(100cqw_at_50%_100cqw)] lg:[clip-path:circle(36cqw_at_36cqw_50%)]",
      },
    },
    {
      imagePosition: HERO_BLOCK_IMAGE_POSITION.left,
      imageEdge: HERO_BLOCK_IMAGE_EDGE.curved,
      class: {
        // Below `lg` the image is above, so the arc is the bottom edge.
        imageColumn:
          "max-lg:[clip-path:circle(100cqw_at_50%_calc(100%_-_100cqw))] lg:[clip-path:circle(36cqw_at_calc(100%_-_36cqw)_50%)]",
      },
    },
    {
      theme: "default",
      class: {
        textColumn: "bg-brand-canvas-inverse",
      },
    },
    {
      theme: "inverse",
      class: {
        textColumn: "bg-brand-canvas-alt",
      },
    },
    {
      theme: "default",
      imageEdge: HERO_BLOCK_IMAGE_EDGE.curved,
      class: {
        section: "bg-brand-canvas-inverse",
      },
    },
    {
      theme: "inverse",
      imageEdge: HERO_BLOCK_IMAGE_EDGE.curved,
      class: {
        section: "bg-brand-canvas-alt",
      },
    },
  ],
  defaultVariants: {
    theme: "default",
    imageEdge: HERO_BLOCK_IMAGE_EDGE.straight,
    imagePosition: HERO_BLOCK_IMAGE_POSITION.right,
  },
})

export const HeroBlock = ({
  title,
  subtitle,
  buttonLabel,
  buttonUrl,
  secondaryButtonLabel,
  secondaryButtonUrl,
  backgroundUrl,
  backgroundUrlImageAdjustment: imageAdjustment,
  blockImage,
  site,
  theme = "default",
  headingLevel,
  contentBlockIndex,
}: HeroBlockProps & ContentBlockIndexProps) => {
  const heroTextColour = HERO_THEME_MAPPINGS.text[theme]
  const heroButton = HERO_THEME_MAPPINGS.button[theme]
  const Tag = getHeadingTag(headingLevel)
  const styles = heroBlockStyles({
    theme,
    imageEdge: blockImage?.imageEdge,
    imagePosition: blockImage?.imagePosition,
  })

  return (
    <section
      className={styles.section()}
      {...contentBlockIndexAttr(contentBlockIndex)}
    >
      <div className={styles.textColumn()}>
        <div
          className={`flex w-full max-w-[548px] flex-col justify-center gap-9 ${heroTextColour}`}
        >
          <div className="flex flex-col gap-6">
            <Tag className="wrap-break-word prose-display-xl text-balance text-[2.25rem] leading-[1.2] md:text-[3rem] md:leading-[1.1] xl:text-[3rem] xl:leading-[1.1]">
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
                variant="solid"
                colorScheme={heroButton}
                isWithFocusVisibleHighlight
                className="h-auto"
              >
                {buttonLabel}
              </LinkButton>
              {secondaryButtonLabel && secondaryButtonUrl && (
                <LinkButton
                  colorScheme={heroButton}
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
      <div className={styles.imageColumn()} style={{ contain: "layout" }}>
        <ImageClientWithAdjustment
          src={backgroundUrl}
          alt=""
          width="100%"
          className={styles.image()}
          imageAdjustment={imageAdjustment}
          assetsBaseUrl={site.assetsBaseUrl}
          lazyLoading={false} // hero is always above the fold
        />
      </div>
    </section>
  )
}
