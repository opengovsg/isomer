import type { TimelineEntryProps } from "~/interfaces/complex/Timeline"
import type { IsomerSiteProps } from "~/types"
import { isFocalApplicable } from "~/interfaces/constants"
import { tv } from "~/lib/tv"
import { getHeadingTag } from "~/utils/getHeadingTag"

import { ImageClientWithAdjustment } from "../../internal/ImageClient"

const createTimelineEntryStyles = tv({
  slots: {
    // The line is drawn per entry. It starts at the first marker
    // (first:before:top-2.5) and stops at the last one (last:before:h-2.5),
    // so nothing trails below the final entry. A lone entry has no line.
    listItem:
      "relative pb-8 pl-7 before:absolute before:bottom-0 before:left-[0.3125rem] before:top-0 before:w-0.5 before:bg-base-divider-medium first:before:top-2.5 last:pb-0 last:before:bottom-auto last:before:h-2.5 only:before:hidden sm:pl-9",
    // ring-white separates the marker from the line behind it. The top
    // offsets centre the 12px marker on the date's first line, which is 24px
    // tall below lg and about 29px from lg.
    marker:
      "absolute left-0 top-1.5 h-3 w-3 rounded-full bg-brand-canvas-inverse ring-4 ring-white lg:top-2",
    // mb-3 under the date and gap-1 in `text` make the date read as the
    // header, with title and description as one group below it.
    date: "prose-display-xs mb-3 break-words text-base-content-strong",
    body: "flex flex-col gap-4",
    // w-72 by aspect-[3/2] is 288 by 192, the same shape as Cards.
    figure: "w-72 max-w-full flex-none",
    imageContainer:
      "aspect-[3/2] w-full overflow-hidden rounded border border-base-divider-subtle bg-base-canvas",
    image: "h-full w-full object-center",
    caption: "prose-label-sm-medium mt-2 break-words text-base-content-subtle",
    text: "flex min-w-0 flex-1 flex-col gap-1",
    // headline-lg stays larger than the 16px description at every width.
    // headline-base drops to 15px below lg.
    title: "prose-headline-lg-semibold break-words text-base-content-strong",
    description:
      "prose-body-base whitespace-pre-line break-words text-base-content",
  },
  variants: {
    hasImage: {
      // Image above the text on mobile, to its left from sm. Same as
      // Contentpic.
      true: { body: "sm:flex-row sm:items-start sm:gap-6" },
    },
    isSameDateAsPrevious: {
      true: {
        listItem: "-mt-2",
        // Hidden from sight but still read out, so each entry makes sense
        // on its own to a screen reader.
        date: "sr-only",
        // With no visible date, the marker lines up with the first line of
        // the title or description.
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
  // The schema requires alt text with an image. This guard covers content
  // saved another way.
  const hasImage = !!imageSrc && !!imageAlt
  // "contain" shows the whole image, so a focal point saved under "cover"
  // must not move it.
  const imageAdjustment = isFocalApplicable(imageFit)
    ? imageSrcImageAdjustment
    : undefined

  return (
    <li className={styles.listItem({ isSameDateAsPrevious })}>
      <span aria-hidden className={styles.marker({ isSameDateAsPrevious })} />

      <p className={styles.date({ isSameDateAsPrevious })}>{date}</p>

      <div className={styles.body({ hasImage })}>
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

        <div className={styles.text()}>
          {title && <TitleTag className={styles.title()}>{title}</TitleTag>}
          <p className={styles.description()}>{description}</p>
        </div>
      </div>
    </li>
  )
}
