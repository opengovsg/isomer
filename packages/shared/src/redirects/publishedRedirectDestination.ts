// An internal path with no query/fragment, trailing slash or file extension in
// its last segment: the shape a published site page has.
const PAGE_PATH_REGEX = /^\/([^?#]*\/)?[^/?#.]+$/

// The destination as visitors are redirected to it. Sites are exported with
// trailing slashes, so an exact redirect to a page gets one to skip the extra
// hop. A wildcard's destination is a prefix the edge resolver appends the
// matched remainder to, so it is left as-is.
export const publishedRedirectDestination = (
  destination: string,
  source: string,
): string =>
  !source.endsWith("/*") && PAGE_PATH_REGEX.test(destination)
    ? `${destination}/`
    : destination
