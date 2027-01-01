import { roleTag, TEST_EMAILS } from "~e2e/helpers/auth"
import {
  expectResourceDraftBlobId,
  expectResourceState,
} from "~e2e/helpers/resource.expect"
import { seedFolderWithPage } from "~e2e/helpers/resource.factory"
import {
  deleteRedirectBySource,
  seedRedirect,
  provisionE2ESite,
} from "~e2e/helpers/site.factory"
import { ensureUserOnboarded } from "~e2e/helpers/user.factory"
import { test } from "~e2e/test"
import { ResourceState, RoleType } from "~prisma/generated/generatedEnums"

let siteId: number

test.beforeAll(async () => {
  const site = await provisionE2ESite({ roles: [RoleType.Publisher] })
  siteId = site.siteId
})

test.describe("publisher", { tag: roleTag("publisher") }, () => {
  test.beforeEach(async () => {
    await ensureUserOnboarded(TEST_EMAILS.publisher)
  })

  test("publish failure shows an error and preserves the draft", async ({
    editor,
  }) => {
    // Arrange: a page whose first-publish URL is already occupied by a live
    // redirect — publishPageResource rejects this with a CONFLICT, the one
    // deterministic, UI-visible publish failure this app produces.
    const { folder, page: seededPage } = await seedFolderWithPage({ siteId })
    const fullPermalink = `/${folder.permalink}/${seededPage.permalink}`
    await seedRedirect({
      siteId,
      source: fullPermalink,
      destination: "https://example.com",
    })

    // Act: publishing fails on the conflicting redirect. The modal closes
    // when the request settles, including this conflict, and the error
    // toast is the only remaining signal.
    await editor.open(siteId, seededPage.id)
    await editor.clickPublish()
    await editor.expectPublishConflictAtPermalink(fullPermalink)

    // Assert: the draft is untouched by the failed attempt
    await editor.expectPublishButtonEnabled()
    await expectResourceState(seededPage.id).toBe(ResourceState.Draft)
    await expectResourceDraftBlobId(seededPage.id).not.toBeNull()
  })

  test("publish succeeds after removing the blocking redirect", async ({
    editor,
  }) => {
    // Arrange: same redirect conflict, failed publish, blocker removed
    const { folder, page: seededPage } = await seedFolderWithPage({ siteId })
    const fullPermalink = `/${folder.permalink}/${seededPage.permalink}`
    await seedRedirect({
      siteId,
      source: fullPermalink,
      destination: "https://example.com",
    })
    await editor.open(siteId, seededPage.id)
    await editor.clickPublish()
    await editor.expectPublishConflictAtPermalink(fullPermalink)
    await deleteRedirectBySource({ siteId, source: fullPermalink })

    // Act
    await editor.clickPublish()
    await editor.expectPublishedToast()

    // Assert
    await expectResourceState(seededPage.id).toBe(ResourceState.Published)
    await expectResourceDraftBlobId(seededPage.id).toBeNull()
  })
})
