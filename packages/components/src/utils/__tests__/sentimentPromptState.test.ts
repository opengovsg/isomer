import { describe, expect, it } from "vitest"

import type { SentimentPromptState } from "../sentimentPromptState"
import {
  canAskForSentiment,
  createSentimentPromptState,
  parseSentimentPromptState,
  recordAsk,
  recordContentPageView,
  recordRated,
} from "../sentimentPromptState"

const TODAY = "2026-11-30"
const RULES = { maxAsks: 2, pagesBetweenAsks: 3 }

// Simulates the visitor opening `count` different content pages
const viewPages = (state: SentimentPromptState, count: number) =>
  Array.from({ length: count }).reduce<SentimentPromptState>(
    (current, _, index) =>
      recordContentPageView(
        current,
        `/page-${current.pagesSinceLastAsk}-${index}`,
      ),
    state,
  )

describe("parseSentimentPromptState", () => {
  it("starts afresh when nothing is stored", () => {
    // Arrange / Act
    const result = parseSentimentPromptState(null, TODAY)

    // Assert
    expect(result).toEqual(createSentimentPromptState(TODAY))
  })

  it("keeps state from today", () => {
    // Arrange
    const stored = {
      date: TODAY,
      hasRated: false,
      askCount: 1,
      pagesSinceLastAsk: 2,
    }

    // Act
    const result = parseSentimentPromptState(JSON.stringify(stored), TODAY)

    // Assert
    expect(result).toEqual(stored)
  })

  it("resets state from a previous day", () => {
    // Arrange
    const stored = {
      date: "2026-11-29",
      hasRated: true,
      askCount: 2,
      pagesSinceLastAsk: 0,
    }

    // Act
    const result = parseSentimentPromptState(JSON.stringify(stored), TODAY)

    // Assert
    expect(result).toEqual(createSentimentPromptState(TODAY))
  })

  it.each([
    "not json",
    "null",
    JSON.stringify({ date: TODAY }),
    JSON.stringify({
      date: TODAY,
      hasRated: "yes",
      askCount: 1,
      pagesSinceLastAsk: 0,
    }),
    JSON.stringify({
      date: TODAY,
      hasRated: false,
      askCount: -1,
      pagesSinceLastAsk: 0,
    }),
  ])("starts afresh when stored state is malformed (%s)", (raw) => {
    // Arrange / Act
    const result = parseSentimentPromptState(raw, TODAY)

    // Assert
    expect(result).toEqual(createSentimentPromptState(TODAY))
  })
})

describe("canAskForSentiment", () => {
  it("asks on the first content page", () => {
    // Arrange
    const state = recordContentPageView(
      createSentimentPromptState(TODAY),
      "/first-page",
    )

    // Act / Assert
    expect(canAskForSentiment(state, RULES)).toBe(true)
  })

  it("does not ask once the visitor has rated", () => {
    // Arrange
    const state = recordRated(createSentimentPromptState(TODAY))

    // Act / Assert
    expect(canAskForSentiment(state, RULES)).toBe(false)
  })

  it("does not ask again until enough pages are in between", () => {
    // Arrange: asked on one page, then 3 more pages opened
    const state = viewPages(recordAsk(createSentimentPromptState(TODAY)), 3)

    // Act / Assert: only 2 pages are in between the ask and the current page
    expect(canAskForSentiment(state, RULES)).toBe(false)
  })

  it("asks again once enough pages are in between", () => {
    // Arrange: asked on one page, then 4 more pages opened
    const state = viewPages(recordAsk(createSentimentPromptState(TODAY)), 4)

    // Act / Assert: 3 pages in between, the current page can ask
    expect(canAskForSentiment(state, RULES)).toBe(true)
  })

  it("does not ask after the daily limit, however many pages are viewed", () => {
    // Arrange
    const askedTwice = recordAsk(
      viewPages(recordAsk(createSentimentPromptState(TODAY)), 4),
    )
    const state = viewPages(askedTwice, 10)

    // Act / Assert
    expect(canAskForSentiment(state, RULES)).toBe(false)
  })

  it("does not ask again after rating, even with enough pages in between", () => {
    // Arrange
    const state = viewPages(
      recordRated(recordAsk(createSentimentPromptState(TODAY))),
      4,
    )

    // Act / Assert
    expect(canAskForSentiment(state, RULES)).toBe(false)
  })
})

describe("recordContentPageView", () => {
  it("does not count a reload of the same page", () => {
    // Arrange
    const asked = recordAsk(
      recordContentPageView(createSentimentPromptState(TODAY), "/news"),
    )

    // Act: reload the page that asked, then open another page and reload it
    const result = ["/news", "/news", "/about", "/about", "/about"].reduce(
      recordContentPageView,
      asked,
    )

    // Assert
    expect(result).toMatchObject({
      pagesSinceLastAsk: 1,
      lastCountedPage: "/about",
    })
  })

  it("counts a page again when the visitor comes back to it later", () => {
    // Arrange
    const asked = recordAsk(createSentimentPromptState(TODAY))

    // Act
    const result = ["/news", "/about", "/news"].reduce(
      recordContentPageView,
      asked,
    )

    // Assert
    expect(result.pagesSinceLastAsk).toBe(3)
  })

  it("does not count pages before the first ask", () => {
    // Arrange / Act
    const state = viewPages(createSentimentPromptState(TODAY), 5)

    // Assert
    expect(state.pagesSinceLastAsk).toBe(0)
  })
})

describe("recordAsk", () => {
  it("resets the page count when asked", () => {
    // Arrange
    const state = viewPages(recordAsk(createSentimentPromptState(TODAY)), 4)

    // Act
    const result = recordAsk(state)

    // Assert
    expect(result).toMatchObject({ askCount: 2, pagesSinceLastAsk: 0 })
  })
})
