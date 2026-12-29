import type { TimelineEntryProps } from "~/interfaces/complex/Timeline"
import type { IsomerSiteProps } from "~/types"
import { isFocalApplicable } from "~/interfaces/constants"
import { tv } from "~/lib/tv"
import { getHeadingTag } from "~/utils/getHeadingTag"

import { ImageClientWithAdjustment } from "../../internal/ImageClient"

const createTimelineEntryStyles = tv({
  slots: {
    listItem:
      "relative pb-12 pl-7 before:absolute before:bottom-0 before:left-[0.3125rem] before:top-0 before:w-0.5 before:bg-base-divider-medium first:before:top-2.5 last:pb-0 last:before:bottom-auto last:before:h-2.5 only:before:hidden sm:pl-9",
    marker:
      "absolute left-0 top-1.5 h-3 w-3 rounded-full bg-brand-canvas-inverse ring-4 ring-white lg:top-2",
    date: "prose-display-xs mb-6 break-words text-base-content-strong",
    body: "flex flex-col gap-4",
    figure: "w-full sm:w-[22.5rem] sm:max-w-full",
    imageContainer:
      "aspect-[3/2] w-full overflow-hidden rounded border border-base-divider-subtle bg-base-canvas",
    image: "h-full w-full object-center",
    caption: "prose-label-sm-medium mt-2 break-words text-base-content-subtle",
    text: "flex min-w-0 flex-col gap-2",
    title: "prose-headline-lg-semibold break-words text-base-content-strong",
    description:
      "prose-body-base whitespace-pre-line break-words text-base-content",
  },
  variants: {
    isSameDateAsPrevious: {
      true: {
        listItem: "-mt-2",
        date: "sr-only",
        marker:
          "left-0.5 top-2 h-2 w-2 border-2 border-brand-canvas-inverse bg-white lg:top-2",
      },
    },
    imageFit: {
      cover: { image: "object-cover" },
      contain: { image: "object-contain" },
    },
  },
  defaultVariants: {
    imageFit: "cover",
  },
})

const styles = createTimelineEntryStyles()

type Props = TimelineEntryProps & {
  isSameDateAsPrevious: boolean
  headingLevel: number
  site: IsomerSiteProps
  shouldLazyLoad?: boolean
}

export const TimelineEntry = ({
  date,
  imageSrc,
  imageSrcImageAdjustment,
  imageAlt,
  imageFit,
  imageCaption,
  title,
  description,
  isSameDateAsPrevious,
  headingLevel,
  site,
  shouldLazyLoad = true,
}: Props) => {
  const TitleTag = getHeadingTag(headingLevel)
  const hasImage = !!imageSrc && !!imageAlt
  const hasDescription = !!description?.trim()
  const imageAdjustment = isFocalApplicable(imageFit)
    ? imageSrcImageAdjustment
    : undefined

  return (
    <li className={styles.listItem({ isSameDateAsPrevious })}>
      <span aria-hidden className={styles.marker({ isSameDateAsPrevious })} />

      <p className={styles.date({ isSameDateAsPrevious })}>{date}</p>

      <div className={styles.body()}>
        <div className={styles.text()}>
          <TitleTag className={styles.title()}>{title}</TitleTag>
          {hasDescription && (
            <p className={styles.description()}>{description}</p>
          )}
        </div>

        {hasImage && (
          <figure className={styles.figure()}>
            <div className={styles.imageContainer()}>
              <ImageClientWithAdjustment
                src={imageSrc}
                alt={imageAlt}
                width="100%"
                className={styles.image({ imageFit })}
                imageAdjustment={imageAdjustment}
                assetsBaseUrl={site.assetsBaseUrl}
                lazyLoading={shouldLazyLoad}
              />
            </div>

            {imageCaption && (
              <figcaption className={styles.caption()}>
                {imageCaption}
              </figcaption>
            )}
          </figure>
        )}
      </div>
    </li>
  )
}
