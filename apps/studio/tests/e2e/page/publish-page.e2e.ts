import crypto from "crypto"
import {
  TEST_EMAILS,
  roleTag,
  withSeededPageEditorAsRole,
} from "~e2e/helpers/auth"
import {
  expectResourceDraftBlobId,
  expectResourceState,
} from "~e2e/helpers/resource.expect"
import {
  SEEDED_PROSE_BLOCK_LABEL,
  seedFolderWithPage,
} from "~e2e/helpers/resource.factory"
import { provisionE2ESite } from "~e2e/helpers/site.factory"
import { getE2EUserId } from "~e2e/helpers/user.db"
import { ensureUserOnboarded } from "~e2e/helpers/user.factory"
import { test } from "~e2e/test"
import { ResourceState, RoleType } from "~prisma/generated/generatedEnums"

let siteId: number

test.beforeAll(async () => {
  const site = await provisionE2ESite({
    roles: [RoleType.Publisher, RoleType.Editor, RoleType.Admin],
  })
  siteId = site.siteId
})

test.describe("publisher", { tag: roleTag("publisher") }, () => {
  test.beforeEach(async () => {
    await ensureUserOnboarded(TEST_EMAILS.publisher)
  })

  test("publisher can publish a draft page", async ({ editor }) => {
    // Arrange
    const { page: seededPage } = await seedFolderWithPage({ siteId })

    // Act
    await editor.open(siteId, seededPage.id)
    await editor.clickPublish()
    await editor.expectPublishedToast()

    // Assert
    await expectResourceState(seededPage.id).toBe(ResourceState.Published)
    await expectResourceDraftBlobId(seededPage.id).toBeNull()
  })

  test("cancelling the publish confirmation leaves the draft untouched", async ({
    editor,
  }) => {
    // Arrange
    const { page: seededPage } = await seedFolderWithPage({ siteId })
    const draftBlobIdBefore = seededPage.draftBlobId

    // Act
    await editor.open(siteId, seededPage.id)
    await editor.cancelPublishConfirmation()

    // Assert
    await editor.expectPublishButtonEnabled()
    await expectResourceState(seededPage.id).toBe(ResourceState.Draft)
    await expectResourceDraftBlobId(seededPage.id).toBe(draftBlobIdBefore)
  })

  test("publisher cannot publish a published page with no pending edits", async ({
    editor,
  }) => {
    // Arrange
    const publisherId = await getE2EUserId(TEST_EMAILS.publisher)
    const { page: seededPage } = await seedFolderWithPage({
      siteId,
      state: ResourceState.Published,
      userId: publisherId,
    })

    // Act
    await editor.open(siteId, seededPage.id)

    // Assert
    await editor.expectPublishButtonDisabled()
    await expectResourceDraftBlobId(seededPage.id).toBeNull()
  })

  test("publisher can edit a published page and republish changes", async ({
    editor,
  }) => {
    // Arrange
    const editedText = `Edited ${crypto.randomUUID().slice(0, 8)}`
    const publisherId = await getE2EUserId(TEST_EMAILS.publisher)
    const { page: seededPage } = await seedFolderWithPage({
      siteId,
      state: ResourceState.Published,
      userId: publisherId,
    })

    // Act
    await editor.open(siteId, seededPage.id)
    await editor.editProseBlock(SEEDED_PROSE_BLOCK_LABEL, editedText)
    await expectResourceDraftBlobId(seededPage.id).not.toBeNull()
    await editor.expectPublishButtonEnabled()
    await editor.clickPublish()
    await editor.expectPublishedToast()

    // Assert
    await expectResourceState(seededPage.id).toBe(ResourceState.Published)
    await expectResourceDraftBlobId(seededPage.id).toBeNull()
    await editor.expectBlockPreview(editedText)
  })
})

test.describe("editor", { tag: roleTag("editor") }, () => {
  test.beforeEach(async () => {
    await ensureUserOnboarded(TEST_EMAILS.editor)
  })

  test("editor sees a disabled Publish button on the page editor", async ({
    editor,
  }) => {
    // Arrange
    const { page: seededPage } = await seedFolderWithPage({ siteId })

    // Act
    await editor.open(siteId, seededPage.id)

    // Assert
    await editor.expectPublishButtonDisabled()
  })
})

test.describe("admin", { tag: roleTag("admin") }, () => {
  test.beforeEach(async () => {
    await ensureUserOnboarded(TEST_EMAILS.admin)
  })

  test("admin sees the Publish button on the page editor", async ({
    editor,
  }) => {
    // Arrange
    const { page: seededPage } = await seedFolderWithPage({ siteId })

    // Act
    await editor.open(siteId, seededPage.id)

    // Assert
    await editor.expectPublishButtonVisible()
    await editor.expectPublishButtonEnabled()
  })
})

test.describe("separation of duties", { tag: roleTag("editor") }, () => {
  test.beforeEach(async () => {
    await ensureUserOnboarded(TEST_EMAILS.editor)
    await ensureUserOnboarded(TEST_EMAILS.publisher)
  })

  test("editor saves a draft and a publisher signs in separately to publish it", async ({
    browser,
    editor,
  }) => {
    // Arrange
    const editedText = `Edited ${crypto.randomUUID().slice(0, 8)}`
    const { page: seededPage } = await seedFolderWithPage({ siteId })

    await editor.open(siteId, seededPage.id)
    await editor.editProseBlock(SEEDED_PROSE_BLOCK_LABEL, editedText)
    await editor.expectPublishButtonDisabled()
    await expectResourceDraftBlobId(seededPage.id).not.toBeNull()

    // Act — publisher publishes the editor's draft in a separate session
    await withSeededPageEditorAsRole(
      browser,
      "publisher",
      siteId,
      seededPage.id,
      async (publisher) => {
        await publisher.editor.clickPublish()
        await publisher.editor.expectPublishedToast()
      },
    )

    // Assert
    await expectResourceState(seededPage.id).toBe(ResourceState.Published)
    await expectResourceDraftBlobId(seededPage.id).toBeNull()
    await editor.reload()
    await editor.expectBlockPreview(editedText)
  })
})
