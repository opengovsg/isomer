// Rules for when the WOGAA Sentiments pop-up may be shown automatically.
// The state is shared across tabs and resets daily (Singapore date):
// - Stop once the visitor has rated
// - Ask at most `maxAsks` times a day
// - Leave at least `pagesBetweenAsks` content pages between asks

export interface SentimentPromptState {
  // Singapore date (yyyy-MM-dd) the state belongs to
  date: string
  hasRated: boolean
  askCount: number
  // Content or article pages viewed since the last ask, including the current one
  pagesSinceLastAsk: number
  // Permalink of the last page counted, so reloading it is not counted again
  lastCountedPage?: string
}

export interface SentimentPromptRules {
  maxAsks: number
  pagesBetweenAsks: number
}

export const createSentimentPromptState = (
  date: string,
): SentimentPromptState => ({
  date,
  hasRated: false,
  askCount: 0,
  pagesSinceLastAsk: 0,
})

const isNonNegativeInteger = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 0

// Parses stored state, starting afresh if it is missing, malformed or from another day
export const parseSentimentPromptState = (
  raw: string | null,
  today: string,
): SentimentPromptState => {
  if (!raw) {
    return createSentimentPromptState(today)
  }

  try {
    const parsed: unknown = JSON.parse(raw)

    if (
      typeof parsed === "object" &&
      parsed !== null &&
      "date" in parsed &&
      parsed.date === today &&
      "hasRated" in parsed &&
      typeof parsed.hasRated === "boolean" &&
      "askCount" in parsed &&
      isNonNegativeInteger(parsed.askCount) &&
      "pagesSinceLastAsk" in parsed &&
      isNonNegativeInteger(parsed.pagesSinceLastAsk)
    ) {
      const lastCountedPage =
        "lastCountedPage" in parsed &&
        typeof parsed.lastCountedPage === "string"
          ? parsed.lastCountedPage
          : undefined

      return {
        date: today,
        hasRated: parsed.hasRated,
        askCount: parsed.askCount,
        pagesSinceLastAsk: parsed.pagesSinceLastAsk,
        lastCountedPage,
      }
    }
  } catch {
    // Fall through to a fresh state
  }

  return createSentimentPromptState(today)
}

// Only views after an ask are counted, as they decide when the next ask is due.
// Viewing the same page again in a row (e.g. a reload) is not counted.
export const recordContentPageView = (
  state: SentimentPromptState,
  permalink: string,
): SentimentPromptState => {
  if (state.lastCountedPage === permalink) {
    return state
  }

  return {
    ...state,
    lastCountedPage: permalink,
    pagesSinceLastAsk:
      state.askCount === 0
        ? state.pagesSinceLastAsk
        : state.pagesSinceLastAsk + 1,
  }
}

export const recordAsk = (
  state: SentimentPromptState,
): SentimentPromptState => ({
  ...state,
  askCount: state.askCount + 1,
  pagesSinceLastAsk: 0,
})

export const recordRated = (
  state: SentimentPromptState,
): SentimentPromptState => ({ ...state, hasRated: true })

export const canAskForSentiment = (
  state: SentimentPromptState,
  { maxAsks, pagesBetweenAsks }: SentimentPromptRules,
) => {
  if (state.hasRated || state.askCount >= maxAsks) {
    return false
  }

  if (state.askCount === 0) {
    return true
  }

  // `pagesSinceLastAsk` includes the current page, so the pages in between
  // the last ask and this one are one fewer
  return state.pagesSinceLastAsk - 1 >= pagesBetweenAsks
}
