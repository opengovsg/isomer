interface SiteWithName {
  config: { siteName?: unknown }
}

// Site configs saved through God mode aren't checked, so a name can be missing.
// Treat it as blank so one bad config can't stop the whole list from loading.
const getSiteName = ({ config }: SiteWithName): string =>
  typeof config.siteName === "string" ? config.siteName : ""

// Sorts sites A–Z by name, ignoring case and reading numbers as numbers
// ("Site 2" before "Site 10"). `site.list` returns sites in id order, so the
// sort happens on the client. Returns a new list; the input is left as is.
export const sortSitesByName = <T extends SiteWithName>(
  sites: readonly T[],
): T[] =>
  [...sites].sort((a, b) =>
    getSiteName(a).localeCompare(getSiteName(b), undefined, {
      sensitivity: "base",
      numeric: true,
    }),
  )
