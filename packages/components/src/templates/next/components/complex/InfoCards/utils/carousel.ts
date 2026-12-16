export function pageCount({
  cardCount,
  cardsPerPage,
}: {
  cardCount: number
  cardsPerPage: number
}): number {
  if (cardsPerPage <= 0) return 1
  return Math.max(1, Math.ceil(cardCount / cardsPerPage))
}

export function pageStartIndex({
  pageIndex,
  cardsPerPage,
  cardCount,
}: {
  pageIndex: number
  cardsPerPage: number
  cardCount: number
}): number {
  if (cardsPerPage <= 0) return 0
  const pages = pageCount({ cardCount, cardsPerPage })
  const clampedPage = Math.min(Math.max(pageIndex, 0), pages - 1)
  if (clampedPage === pages - 1) {
    return Math.max(0, cardCount - cardsPerPage)
  }
  return clampedPage * cardsPerPage
}

export function pageIndexForFirstVisibleCard({
  firstVisibleIndex,
  cardsPerPage,
  cardCount,
}: {
  firstVisibleIndex: number
  cardsPerPage: number
  cardCount: number
}): number {
  const pages = pageCount({ cardCount, cardsPerPage })
  for (let page = pages - 1; page >= 0; page--) {
    const start = pageStartIndex({ pageIndex: page, cardsPerPage, cardCount })
    const end = start + cardsPerPage
    if (firstVisibleIndex >= start && firstVisibleIndex < end) {
      return page
    }
  }
  return 0
}
