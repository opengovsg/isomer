interface SiteWithName {
  config: { siteName: string }
}

const compareSiteNames = (a: SiteWithName, b: SiteWithName): number =>
  a.config.siteName.localeCompare(b.config.siteName, undefined, {
    sensitivity: "base",
    numeric: true,
  })

// Filters sites whose name contains the search term (case-insensitive) and
// sorts them A–Z by name. `site.list` returns every site the user can see,
// ordered by id, so both happen on the client.
export const filterAndSortSites = <T extends SiteWithName>(
  sites: readonly T[],
  searchTerm: string,
): T[] => {
  const normalisedTerm = searchTerm.trim().toLowerCase()

  const matchingSites =
    normalisedTerm === ""
      ? [...sites]
      : sites.filter(({ config }) =>
          config.siteName.toLowerCase().includes(normalisedTerm),
        )

  return matchingSites.sort(compareSiteNames)
}
