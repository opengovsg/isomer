// Splits a search query into unique, lowercased words. Shared by Studio's
// searches (page search on the server, site search on the dashboard) so they
// read a query the same way.
export const tokenizeSearchQuery = (query: string): string[] => [
  ...new Set(query.trim().toLowerCase().split(/\s+/).filter(Boolean)),
]
