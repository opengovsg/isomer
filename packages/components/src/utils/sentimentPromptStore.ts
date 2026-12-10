import type { SentimentPromptState } from "./sentimentPromptState"
import { parseSentimentPromptState } from "./sentimentPromptState"

export type SentimentPromptStorage = Pick<Storage, "getItem" | "setItem">

interface CreateSentimentPromptStoreParams {
  // Lazy, as even accessing `window.localStorage` can throw when it is blocked
  getStorage: () => SentimentPromptStorage
  storageKey: string
  getToday: () => string
}

// Loads and saves the shared prompt state. Falls back to in-memory state when
// storage is blocked or full (e.g. some private modes), so the limits still
// hold across client-side navigation within the tab.
export const createSentimentPromptStore = ({
  getStorage,
  storageKey,
  getToday,
}: CreateSentimentPromptStoreParams) => {
  let inMemoryState: string | null = null
  // Once storage fails, what is stored may be stale, so keep using memory instead
  let canUseStorage = true

  const read = (): SentimentPromptState => {
    let raw = inMemoryState

    if (canUseStorage) {
      try {
        raw = getStorage().getItem(storageKey)
      } catch {
        canUseStorage = false
      }
    }

    return parseSentimentPromptState(raw, getToday())
  }

  const write = (state: SentimentPromptState) => {
    const raw = JSON.stringify(state)
    inMemoryState = raw

    if (!canUseStorage) {
      return
    }

    try {
      getStorage().setItem(storageKey, raw)
    } catch {
      canUseStorage = false
    }
  }

  return { read, write }
}
