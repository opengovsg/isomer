// Matches absolute http(s) URLs and site-relative paths, e.g. "https://x.gov.sg/a" or "/a/b".
// Plain words containing a slash, like "24/7", are left alone.
const URL_LIKE_REGEX = /^(https?:\/\/|\/)/

// Matches a dotted hostname followed by a path, as copied without a scheme:
// "www.agency.gov.sg/a" matches; "24/7" does not, as it has no dot.
const BARE_HOST_REGEX = /^[a-z0-9-]+(\.[a-z0-9-]+)+\//

const URL_BASE = "https://placeholder.invalid"

// The path of a URL-like token, without its origin, query or fragment; null for a plain word.
// "https://www.agency.gov.sg/media/dc24-01/?ref=1#top" -> "/media/dc24-01/"
const toSearchPath = (token: string): string | null => {
  const url = BARE_HOST_REGEX.test(token) ? `https://${token}` : token
  if (!URL_LIKE_REGEX.test(url)) {
    return null
  }

  // A URL still being typed ("https://", "//") has nothing to search yet
  if (!URL.canParse(url, URL_BASE)) {
    return ""
  }

  return new URL(url, URL_BASE).pathname
}

// Only a resource's own slug is searchable, so a URL searches by its last segment
const toSearchTerm = (token: string): string => {
  const path = toSearchPath(token)
  if (path === null) {
    return token
  }

  return path.split("/").filter(Boolean).at(-1) ?? ""
}

const splitSearchQuery = (query: string): string[] =>
  query.trim().toLowerCase().split(/\s+/).filter(Boolean)

export const tokenizeSearchQuery = (query: string): string[] => [
  ...new Set(splitSearchQuery(query).map(toSearchTerm).filter(Boolean)),
]

// What the browser sends: URLs become their paths, so parameters like ?token= stay client-side
export const normalizeSearchQuery = (query: string): string =>
  splitSearchQuery(query)
    .map((token) => toSearchPath(token) ?? token)
    .filter(Boolean)
    .join(" ")

// Paths of URL-like terms, used to rank the page at a pasted URL above others sharing its slug
export const getSearchPaths = (query: string): string[] =>
  splitSearchQuery(query)
    .map(toSearchPath)
    .filter((path): path is string => !!path && path !== "/")

// Escapes ILIKE wildcards (and the escape character itself) so terms match literally
export const escapeLikePattern = (term: string): string =>
  term.replace(/[\\%_]/g, "\\$&")
