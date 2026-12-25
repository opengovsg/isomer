import type { HeroGradientQuickLinksProps } from "~/interfaces/complex/Hero/Hero"
import { twMerge } from "~/lib/twMerge"
import { getHeadingTag } from "~/utils/getHeadingTag"

import {
  contentBlockIndexAttr,
  type ContentBlockIndexProps,
} from "../../../../../render/contentBlockIndex"
import { ComponentContent } from "../../../../internal/customCssClass"
import { ImageClientWithAdjustment } from "../../../../internal/ImageClient"
import { QuickLinks } from "./QuickLinks"

export const HeroGradientQuickLinks = ({
  title,
  subtitle,
  backgroundUrl,
  backgroundUrlImageAdjustment: imageAdjustment,
  actions,
  site,
  headingLevel,
  contentBlockIndex,
}: HeroGradientQuickLinksProps & ContentBlockIndexProps) => {
  const HeroTag = getHeadingTag(headingLevel)

  return (
    <section
      className="bg-white pb-12 md:pb-16"
      {...contentBlockIndexAttr(contentBlockIndex)}
    >
      {/*
        Row 1 is the hero copy (py-16 matches the title's inset from the banner top).
        Quick links span rows 2–3, with their top aligned below the description.
        The image covers rows 1–2: 25% of the panel below lg (1fr of 1fr+3fr), 50% at lg.
        Row 3 stays in flow, so the section padding starts at the panel bottom.
      */}
      <div className="grid w-full grid-cols-1 grid-rows-[auto_minmax(0,1fr)_minmax(0,3fr)] lg:grid-rows-[auto_minmax(0,1fr)_minmax(0,1fr)]">
        <div
          className="relative col-start-1 row-start-1 row-end-3 overflow-hidden"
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
            lazyLoading={false}
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[rgba(0,0,0,85%)] to-[rgba(0,0,0,10%)] xl:from-[rgba(0,0,0,100%)]" />
        </div>

        <div
          className={twMerge(
            ComponentContent,
            "relative z-10 col-start-1 row-start-1 flex w-full min-w-0 flex-row justify-start py-16 text-start text-base-content-inverse",
          )}
        >
          <div className="flex w-full flex-col gap-9 sm:w-3/5 xl:max-w-[50%]">
            <div className="flex flex-col gap-6">
              <HeroTag className="prose-display-xl break-words text-[2.25rem] leading-[1.2] md:text-[3rem] md:leading-[1.1] xl:text-[3rem] xl:leading-[1.1]">
                {title}
              </HeroTag>
              {subtitle && (
                <p className="prose-title-lg-regular text-[1.125rem] md:text-[1.5rem]">
                  {subtitle}
                </p>
              )}
            </div>
          </div>
        </div>

        <div
          className={twMerge(
            ComponentContent,
            "z-20 col-start-1 row-start-2 row-end-4 w-full min-w-0 self-stretch",
          )}
        >
          <QuickLinks
            actions={actions}
            site={site}
            headingLevel={headingLevel}
          />
        </div>
      </div>
    </section>
  )
}
