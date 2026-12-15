// Matches absolute http(s) URLs and site-relative paths, e.g. "https://x.gov.sg/a" or "/a/b".
// Plain words containing a slash, like "24/7", are left alone.
const URL_LIKE_REGEX = /^(https?:\/\/|\/)/

const URL_BASE = "https://placeholder.invalid"

// Only a resource's own slug is searchable, so a pasted URL searches by its last segment:
// "https://www.agency.gov.sg/media/dc24-01/?ref=1#top" -> "dc24-01"
const toSearchTerm = (token: string): string => {
  if (!URL_LIKE_REGEX.test(token)) {
    return token
  }

  // A URL still being typed ("https://", "//") has nothing to search yet
  if (!URL.canParse(token, URL_BASE)) {
    return ""
  }

  const { pathname } = new URL(token, URL_BASE)
  return pathname.split("/").filter(Boolean).at(-1) ?? ""
}

export const tokenizeSearchQuery = (query: string): string[] => [
  ...new Set(
    query.trim().toLowerCase().split(/\s+/).map(toSearchTerm).filter(Boolean),
  ),
]

// Escapes ILIKE wildcards (and the escape character itself) so terms match literally
export const escapeLikePattern = (term: string): string =>
  term.replace(/[\\%_]/g, "\\$&")
