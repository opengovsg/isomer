import type { PartialDeep } from "type-fest"
import { expect } from "@playwright/test"

import { getCollectionItemTitles, getDraftIndexPage } from "./collection.db"

type DraftIndexPage = NonNullable<Awaited<ReturnType<typeof getDraftIndexPage>>>

export const expectDraftIndexPageMatches = (
  indexPageId: string,
  expected: PartialDeep<DraftIndexPage>,
) => expect.poll(() => getDraftIndexPage(indexPageId)).toMatchObject(expected)

/** Item titles under the collection, compared after sorting both sides. */
export const expectCollectionItemTitles = (
  collectionId: string,
  titles: string[],
) =>
  expect
    .poll(async () =>
      (await getCollectionItemTitles(collectionId))
        .map((item) => item.title)
        .sort(),
    )
    .toEqual([...titles].sort())
