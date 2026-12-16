import type { TimelineProps } from "~/interfaces"
import { tv } from "~/lib/tv"
import { getHeadingTag } from "~/utils/getHeadingTag"

import { ComponentContent } from "../../internal/customCssClass"
import { TimelineEntry } from "./TimelineEntry"

const createTimelineStyles = tv({
  slots: {
    outerContainer: "mt-14 bg-white first:mt-0",
    contentContainer: `${ComponentContent}`,
    innerContainer: "flex flex-col gap-8",
    // gap-3 keeps the summary with its title. Steps and InfoCols use gap-6
    // here.
    header: "flex w-full max-w-[47.5rem] flex-col items-start gap-3 text-left",
    headerTitle: "prose-display-sm break-words text-base-content-strong",
    headerSubtitle: "prose-body-base break-words text-base-content",
    list: "flex flex-col",
  },
})

const styles = createTimelineStyles()

export const Timeline = ({
  id,
  title,
  subtitle,
  entries,
  site,
  headingLevel,
  shouldLazyLoad,
}: TimelineProps) => {
  const TitleTag = getHeadingTag(headingLevel)

  return (
    <section id={id} className={styles.outerContainer()}>
      <div className={styles.contentContainer()}>
        <div className={styles.innerContainer()}>
          {(title || subtitle) && (
            <div className={styles.header()}>
              {title && (
                <TitleTag className={styles.headerTitle()}>{title}</TitleTag>
              )}

              {subtitle && (
                <p className={styles.headerSubtitle()}>{subtitle}</p>
              )}
            </div>
          )}

          <ol className={styles.list()}>
            {entries.map((entry, index) => (
              <TimelineEntry
                key={index}
                {...entry}
                // Entries that repeat the date above show the date once.
                isSameDateAsPrevious={
                  index > 0 &&
                  entries[index - 1]?.date?.trim() === entry.date?.trim()
                }
                // Always one level below the block title's, even with no
                // title. A timeline with no title usually sits under a
                // heading in a text block, and its entries belong under that.
                headingLevel={headingLevel + 1}
                site={site}
                shouldLazyLoad={shouldLazyLoad}
              />
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}
