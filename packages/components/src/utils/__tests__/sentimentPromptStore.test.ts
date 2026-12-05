import { describe, expect, it, vi } from "vitest"

import type { SentimentPromptStorage } from "../sentimentPromptStore"
import {
  canAskForSentiment,
  recordAsk,
  recordContentPageView,
} from "../sentimentPromptState"
import { createSentimentPromptStore } from "../sentimentPromptStore"

const TODAY = "2026-11-30"
const STORAGE_KEY = "test-sentiment-prompt"
const RULES = { maxAsks: 2, pagesBetweenAsks: 3 }

const createWorkingStorage = (): SentimentPromptStorage => {
  const items = new Map<string, string>()
  return {
    getItem: vi.fn((key: string) => items.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => {
      items.set(key, value)
    }),
  }
}

const throwingStorage: SentimentPromptStorage = {
  getItem: () => {
    throw new Error("Storage is blocked")
  },
  setItem: () => {
    throw new Error("Storage is blocked")
  },
}

const createStore = (getStorage: () => SentimentPromptStorage) =>
  createSentimentPromptStore({
    getStorage,
    storageKey: STORAGE_KEY,
    getToday: () => TODAY,
  })

// Mirrors what the client does on each content page: count the page view,
// then ask if the rules allow it. Returns whether it asked.
const visitPage = (
  store: ReturnType<typeof createStore>,
  permalink: string,
) => {
  const state = recordContentPageView(store.read(), permalink)
  store.write(state)

  if (!canAskForSentiment(state, RULES)) {
    return false
  }

  store.write(recordAsk(store.read()))
  return true
}

const visitPages = (store: ReturnType<typeof createStore>, count: number) =>
  Array.from({ length: count }, (_, index) =>
    visitPage(store, `/page-${index}`),
  )

describe("createSentimentPromptStore", () => {
  it("saves state to storage when it works", () => {
    // Arrange
    const storage = createWorkingStorage()
    const store = createStore(() => storage)

    // Act
    visitPage(store, "/news")

    // Assert
    expect(storage.setItem).toHaveBeenCalledWith(
      STORAGE_KEY,
      expect.stringContaining('"askCount":1'),
    )
    expect(createStore(() => storage).read()).toMatchObject({ askCount: 1 })
  })

  describe("when storage throws", () => {
    it("keeps the limits using in-memory state", () => {
      // Arrange
      const store = createStore(() => throwingStorage)

      // Act: 10 different content pages in the same tab
      const asked = visitPages(store, 10)

      // Assert: asked on the 1st page, then again after 3 pages in between
      expect(asked).toEqual([
        true,
        false,
        false,
        false,
        true,
        false,
        false,
        false,
        false,
        false,
      ])
      expect(store.read()).toMatchObject({ askCount: 2 })
    })

    it("keeps the limits when even accessing storage throws", () => {
      // Arrange
      const store = createStore(() => {
        throw new Error("SecurityError")
      })

      // Act
      const asked = visitPages(store, 10)

      // Assert
      expect(asked.filter(Boolean)).toHaveLength(2)
    })
  })

  describe("when storage reads work but writes fail", () => {
    it("stops reading stale stored state after the first failed write", () => {
      // Arrange: storage that returns a fresh state but can't save (e.g. full)
      const storage: SentimentPromptStorage = {
        getItem: vi.fn(() => null),
        setItem: vi.fn(() => {
          throw new Error("QuotaExceededError")
        }),
      }
      const store = createStore(() => storage)

      // Act
      const asked = visitPages(store, 10)

      // Assert: limits still hold, and storage is no longer read after failing
      expect(asked.filter(Boolean)).toHaveLength(2)
      expect(storage.getItem).toHaveBeenCalledTimes(1)
      expect(storage.setItem).toHaveBeenCalledTimes(1)
    })
  })
})
