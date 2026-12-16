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
    header: "flex w-full max-w-[47.5rem] flex-col items-start gap-6 text-left",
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
                // With no block title, entry titles take its heading level so
                // the page outline doesn't skip a level.
                headingLevel={title ? headingLevel + 1 : headingLevel}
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
