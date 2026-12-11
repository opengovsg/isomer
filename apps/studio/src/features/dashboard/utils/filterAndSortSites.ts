import { tokenizeSearchQuery } from "~/utils/tokenizeSearchQuery"

interface SiteWithName {
  config: { siteName: string }
}

const compareSiteNames = (a: SiteWithName, b: SiteWithName): number =>
  a.config.siteName.localeCompare(b.config.siteName, undefined, {
    sensitivity: "base",
    numeric: true,
  })

// Same rule as Studio's page search (`getSearchResults` in resource.service):
// a word matches if the name starts with it or has it right after a space.
const nameHasWordStartingWith = (lowercasedName: string, word: string) =>
  lowercasedName.startsWith(word) || lowercasedName.includes(` ${word}`)

// Keeps sites whose name matches every word in the search term, in any order,
// and sorts them A–Z by name. `site.list` returns every site the user can see,
// ordered by id, so both happen on the client.
export const filterAndSortSites = <T extends SiteWithName>(
  sites: readonly T[],
  searchTerm: string,
): T[] => {
  const words = tokenizeSearchQuery(searchTerm)

  const matchingSites = sites.filter(({ config }) => {
    const lowercasedName = config.siteName.toLowerCase()
    return words.every((word) => nameHasWordStartingWith(lowercasedName, word))
  })

  return matchingSites.sort(compareSiteNames)
}
