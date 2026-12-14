import type { PartialDeep } from "type-fest"
import type {
  ResourceState,
  ResourceType,
} from "~prisma/generated/generatedEnums"
import { expect } from "@playwright/test"

import {
  getResource,
  getResourceByTitle,
  getResourceDraftBlobContent,
  getResourceDraftBlobId,
  getResourceDraftTagged,
  getResourceId,
  getResourceParentId,
  getResourcePermalink,
  getResourceScheduledAt,
  getResourceScheduledBy,
  getResourceState,
  getResourceTitle,
  listResourcesByParent,
} from "./resource.db"

type Resource = NonNullable<Awaited<ReturnType<typeof getResource>>>
type ResourceByTitle = NonNullable<
  Awaited<ReturnType<typeof getResourceByTitle>>
>

export const expectResourceMatches = (
  resourceId: string,
  expected: PartialDeep<Resource>,
) => expect.poll(() => getResource(resourceId)).toMatchObject(expected)

/** The draft is tagged with at least these tag option ids. */
export const expectResourceDraftTagged = (
  resourceId: string,
  optionIds: string[],
) =>
  expect
    .poll(() => getResourceDraftTagged(resourceId))
    .toEqual(expect.arrayContaining(optionIds))

export const expectResourcesByParentCount = (
  opts: { siteId: number; parentId: string; type: ResourceType },
  count: number,
) =>
  expect
    .poll(async () => (await listResourcesByParent(opts)).length)
    .toBe(count)

export const expectResourceByTitleMatches = (
  opts: { siteId: number; title: string },
  expected: PartialDeep<ResourceByTitle>,
) => expect.poll(() => getResourceByTitle(opts)).toMatchObject(expected)

export const expectNoResourceWithTitle = (opts: {
  siteId: number
  title: string
}) => expect.poll(() => getResourceByTitle(opts)).toBeUndefined()

export const expectResourceExists = (resourceId: string) =>
  expect.poll(() => getResourceId(resourceId)).toBe(resourceId)

export const expectResourceDeleted = (resourceId: string) =>
  expect.poll(() => getResourceId(resourceId)).toBeNull()

/** `null` asserts the resource sits at the site root. */
export const expectResourceParentId = (
  resourceId: string,
  parentId: string | null,
) => expect.poll(() => getResourceParentId(resourceId)).toBe(parentId)

export const expectResourceTitle = (resourceId: string, title: string) =>
  expect.poll(() => getResourceTitle(resourceId)).toBe(title)

export const expectResourceState = (resourceId: string, state: ResourceState) =>
  expect.poll(() => getResourceState(resourceId)).toBe(state)

/** `null` asserts there is no draft (e.g. after publishing). */
export const expectResourceDraftBlobId = (
  resourceId: string,
  draftBlobId: string | null,
) => expect.poll(() => getResourceDraftBlobId(resourceId)).toBe(draftBlobId)

export const expectResourceHasDraft = (resourceId: string) =>
  expect.poll(() => getResourceDraftBlobId(resourceId)).not.toBeNull()

export const expectResourceDraftBlobContains = (
  resourceId: string,
  text: string,
) => expect.poll(() => getResourceDraftBlobContent(resourceId)).toContain(text)

export const expectResourcePermalink = (
  resourceId: string,
  permalink: string,
) => expect.poll(() => getResourcePermalink(resourceId)).toBe(permalink)

export const expectResourceScheduled = (resourceId: string) =>
  expect.poll(() => getResourceScheduledAt(resourceId)).not.toBeNull()

export const expectResourceNotScheduled = (resourceId: string) =>
  expect.poll(() => getResourceScheduledAt(resourceId)).toBeNull()

export const expectResourceScheduledBySet = (resourceId: string) =>
  expect.poll(() => getResourceScheduledBy(resourceId)).not.toBeNull()

export const expectResourceScheduledByCleared = (resourceId: string) =>
  expect.poll(() => getResourceScheduledBy(resourceId)).toBeNull()

export const expectResourceScheduledAtChangesAfter = async (
  resourceId: string,
  action: () => Promise<void>,
) => {
  await expectResourceScheduled(resourceId)
  const before = await getResourceScheduledAt(resourceId)
  await action()
  await expectResourceScheduled(resourceId)
  await expect
    .poll(() => getResourceScheduledAt(resourceId))
    .not.toEqual(before)
}

export const expectResourceDraftBlobUnchangedAfter = async (
  resourceId: string,
  action: () => Promise<void>,
) => {
  const before = await getResourceDraftBlobContent(resourceId)
  await action()
  await expect.poll(() => getResourceDraftBlobContent(resourceId)).toBe(before)
}
