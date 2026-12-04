import { REFERENCE_LINK_REGEX } from "@opengovsg/isomer-components"
import { differenceInMinutes, format, isToday, isYesterday } from "date-fns"
import { redirectKind } from "~/schemas/redirect"

// Coarse relative time for the "Added" column, matching the design:
// "just now" → "today" → "yesterday" → "12 Sep 2024"
export const formatAddedAt = (date: Date): string => {
  if (differenceInMinutes(new Date(), date) < 5) return "just now"
  if (isToday(date)) return "today"
  if (isYesterday(date)) return "yesterday"
  return format(date, "d MMM yyyy")
}

// Internal-page destinations are stored as "[resource:siteId:resourceId]"
// references; literal paths and external URLs are not. Anchored (the shared
// REFERENCE_LINK_REGEX is not) so a destination only counts as a reference when
// it is exactly one — an external URL merely containing the substring doesn't.
const REFERENCE_DESTINATION_REGEX = new RegExp(
  `^${REFERENCE_LINK_REGEX.source}$`,
)
export const isReferenceDestination = (destination: string): boolean =>
  REFERENCE_DESTINATION_REGEX.test(destination)

// Resolved info for a stored internal destination: a reference's current
// permalink for display (null once the page is gone), and `warn` — true when the
// destination has no published page behind it (missing or not-yet-published).
export interface ResolvedDestination {
  permalink: string | null
  warn: boolean
}

// Resolution state of a stored destination for display. The status is a stable
// sentinel — user-facing copy for the "missing" case lives at the render site,
// so the wording can change without touching this logic.
export type DestinationDisplay =
  | { status: "resolving" }
  | { status: "missing" }
  | { status: "resolved"; label: string }

const publishedReferencePath = (
  permalink: string,
  isWildcard: boolean,
): string =>
  isWildcard || permalink.endsWith("/") ? permalink : `${permalink}/`

// A literal internal path with no query/fragment, trailing slash or file
// extension in its last segment. Keep in sync with the literal-path case of
// GET_REDIRECTS in tooling/build/scripts/publishing/queries.ts.
const SLASHABLE_LITERAL_PATH_REGEX = /^\/([^?#]*\/)?[^/?#.]+$/

const publishedLiteralPath = (path: string, isWildcard: boolean): string =>
  !isWildcard && SLASHABLE_LITERAL_PATH_REGEX.test(path) ? `${path}/` : path

// Maps a stored destination to its display state: a reference resolves to the
// page's current permalink (or "missing" once we know the page is gone), and is
// "resolving" until the lookup lands. Resolved paths show as published, with
// the trailing slash an exact redirect gets.
export const getDestinationDisplay = (
  destination: string,
  source: string,
  infoByDestination: Map<string, ResolvedDestination>,
): DestinationDisplay => {
  if (!isReferenceDestination(destination)) {
    return {
      status: "resolved",
      label: publishedLiteralPath(
        destination,
        redirectKind(source) === "wildcard",
      ),
    }
  }
  const info = infoByDestination.get(destination)
  if (!info) {
    return { status: "resolving" }
  }
  if (info.permalink === null) {
    return { status: "missing" }
  }
  return {
    status: "resolved",
    label: publishedReferencePath(
      info.permalink,
      redirectKind(source) === "wildcard",
    ),
  }
}

// Whether the table should flag this destination as leading nowhere (missing or
// not-yet-published). Driven by the server's resolved `warn`; external URLs and
// still-resolving references don't warn.
export const shouldWarnDestination = (
  destination: string,
  infoByDestination: Map<string, ResolvedDestination>,
): boolean => infoByDestination.get(destination)?.warn ?? false
