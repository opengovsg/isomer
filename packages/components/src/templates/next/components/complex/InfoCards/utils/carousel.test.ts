import { describe, expect, it } from "vitest"

import {
  pageCount,
  pageIndexForFirstVisibleCard,
  pageStartIndex,
} from "./carousel"

describe("pageCount", () => {
  it("counts pages from the cards that fit in the viewport", () => {
    // Act / Assert
    expect(pageCount({ cardCount: 7, cardsPerPage: 3 })).toBe(3)
    expect(pageCount({ cardCount: 4, cardsPerPage: 3 })).toBe(2)
    expect(pageCount({ cardCount: 3, cardsPerPage: 3 })).toBe(1)
    expect(pageCount({ cardCount: 3, cardsPerPage: 1 })).toBe(3)
    expect(pageCount({ cardCount: 0, cardsPerPage: 3 })).toBe(1)
  })
})

describe("pageStartIndex", () => {
  it("starts each non-last page on a card boundary", () => {
    // Act / Assert
    expect(
      pageStartIndex({ pageIndex: 0, cardsPerPage: 3, cardCount: 7 }),
    ).toBe(0)
    expect(
      pageStartIndex({ pageIndex: 1, cardsPerPage: 3, cardCount: 7 }),
    ).toBe(3)
  })

  it("aligns the last page to the final cards", () => {
    // Act / Assert
    expect(
      pageStartIndex({ pageIndex: 2, cardsPerPage: 3, cardCount: 7 }),
    ).toBe(4)
    expect(
      pageStartIndex({ pageIndex: 1, cardsPerPage: 2, cardCount: 7 }),
    ).toBe(2)
    expect(
      pageStartIndex({ pageIndex: 3, cardsPerPage: 2, cardCount: 7 }),
    ).toBe(5)
  })

  it("returns zero when cards per page is not positive", () => {
    // Arrange / Act / Assert
    expect(
      pageStartIndex({ pageIndex: 1, cardsPerPage: 0, cardCount: 7 }),
    ).toBe(0)
  })
})

describe("pageIndexForFirstVisibleCard", () => {
  it("keeps the page that contains the first visible card when the page size changes", () => {
    // Act / Assert
    expect(
      pageIndexForFirstVisibleCard({
        firstVisibleIndex: 0,
        cardsPerPage: 2,
        cardCount: 7,
      }),
    ).toBe(0)
    expect(
      pageIndexForFirstVisibleCard({
        firstVisibleIndex: 3,
        cardsPerPage: 2,
        cardCount: 7,
      }),
    ).toBe(1)
    expect(
      pageIndexForFirstVisibleCard({
        firstVisibleIndex: 4,
        cardsPerPage: 2,
        cardCount: 7,
      }),
    ).toBe(2)
    expect(
      pageIndexForFirstVisibleCard({
        firstVisibleIndex: 4,
        cardsPerPage: 1,
        cardCount: 7,
      }),
    ).toBe(4)
  })

  it("clamps a desktop last page onto the last tablet page when the ranges overlap", () => {
    // Arrange
    const firstVisible = pageStartIndex({
      pageIndex: 2,
      cardsPerPage: 3,
      cardCount: 7,
    })

    // Act / Assert
    expect(
      pageIndexForFirstVisibleCard({
        firstVisibleIndex: firstVisible,
        cardsPerPage: 2,
        cardCount: 7,
      }),
    ).toBe(2)
    expect(
      pageIndexForFirstVisibleCard({
        firstVisibleIndex: 5,
        cardsPerPage: 2,
        cardCount: 7,
      }),
    ).toBe(3)
  })
})
