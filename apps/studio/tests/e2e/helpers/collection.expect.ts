import { expect } from "@playwright/test"

import { getCollectionItemTitles, getDraftIndexPage } from "./collection.db"

export const expectDraftIndexPage = (indexPageId: string) =>
  expect.poll(() => getDraftIndexPage(indexPageId))

export const expectCollectionItemTitlesSorted = (collectionId: string) =>
  expect.poll(async () =>
    (await getCollectionItemTitles(collectionId))
      .map((item) => item.title)
      .sort(),
  )
