import type { ImageProps } from "~/interfaces"
import type { ImageAdjustment } from "~/interfaces/complex/Image"
import type { IMAGE_FIT } from "~/interfaces/constants"
import type {
  DateTaggedItem,
  FormattedDate,
  IsomerSiteProps,
  TagGroup,
} from "~/types"

import type { DateFilterDisplayEntry } from "./DateFilter"

interface BaseCardProps {
  // NOTE: All groups (pills + plaintext combined), used for filter matching
  // (see getFilteredItems/getTagFilters) — derived from `tagged` + `tagCategories`,
  // no legacy fallback.
  tags?: TagGroup[]
  // NOTE: Same as `tags`, but only includes groups shown as pills
  // (see getPillAndPlaintextTags) — plaintext groups are shown via `plaintextTags`
  pillTags?: TagGroup[]
  id: string
  date?: Date
  lastModified: string
  // NOTE: Same shape as `pillTags`, but only includes groups shown as plaintext
  // — rendered as comma-joined text, dot-separated between groups (see PlaintextTags)
  plaintextTags?: TagGroup[]
  // NOTE: one entry per date-type filter the item has a raw value for — used
  // for filter matching (see getFilteredItems' range-overlap check).
  dateTagged?: DateTaggedItem[]
  // NOTE: server-precomputed label + date text for DateFilterDates.
  dateFilterDisplayEntries?: DateFilterDisplayEntry[]
  title: string
  url: string
  description: string
  image?: Pick<ImageProps, "src" | "alt"> & {
    imageFit?: (typeof IMAGE_FIT)[keyof typeof IMAGE_FIT]
    // Written by the adjustment modal. Absent means unedited. The crop is
    // baked into `src`, and focal applies only under imageFit "cover".
    imageAdjustment?: ImageAdjustment
  }
  isContainNeeded?: boolean
  site: IsomerSiteProps
}

interface ArticleCardProps extends BaseCardProps {
  variant: "article"
}

interface LinkCardProps extends BaseCardProps {
  variant: "link"
}

export type AllCardProps = ArticleCardProps | LinkCardProps

// NOTE: This is client-side rendering and we want as much pre-processing
// on the server as possible to improve performance + reduce file and bandwidth size
// Thus, only the necessary props are passed to this component.
export type CollectionCardProps = Pick<
  AllCardProps,
  | "id"
  | "date"
  | "plaintextTags"
  | "title"
  | "description"
  | "image"
  | "tags"
  | "pillTags"
  | "isContainNeeded"
  | "dateTagged"
  | "dateFilterDisplayEntries"
> & {
  referenceLinkHref: string | undefined
  // Optional aliases kept so Storybook and older callers still work.
  // processCollectionItems omits them so the collection island does not
  // duplicate `title` / `image.src` in the HTML payload.
  imageSrc?: string
  itemTitle?: string
  formattedDate?: FormattedDate
}

// NOTE: This is to ensure no additional props are being passed to this component
export type ProcessedCollectionCardProps = CollectionCardProps &
  Record<string, never>
