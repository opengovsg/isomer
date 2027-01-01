import { roleTag, TEST_EMAILS } from "~e2e/helpers/auth"
import { expectResource } from "~e2e/helpers/resource.expect"
import { seedFolder, seedPublishedPage } from "~e2e/helpers/resource.factory"
import { provisionE2ESite } from "~e2e/helpers/site.factory"
import { getE2EUserId } from "~e2e/helpers/user.db"
import { ensureUserOnboarded } from "~e2e/helpers/user.factory"
import { test } from "~e2e/test"
import {
  ResourceType,
  RoleType,
  ScheduledAction,
} from "~prisma/generated/generatedEnums"

// A week out, so the 11:00 AM slot is always past the schedule lead time.
const WEEK_FROM_NOW = () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)

let siteId: number
let adminId: string

test.beforeAll(async () => {
  const site = await provisionE2ESite({ roles: [RoleType.Admin] })
  siteId = site.siteId
  // Admin publishes the seeded live versions below.
  adminId = await getE2EUserId(TEST_EMAILS.admin)
})

test.describe("admin", { tag: roleTag("admin") }, () => {
  test.beforeEach(async () => {
    await ensureUserOnboarded(TEST_EMAILS.admin)
  })

  test("admin can unpublish a live page immediately", async ({ editor }) => {
    // Arrange
    const { page: live } = await seedPublishedPage({ siteId, userId: adminId })

    // Act
    await editor.open(siteId, live.id)
    await editor.openUnpublishModal()
    await editor.unpublishNow()

    // Assert
    await editor.expectUnpublishedToast()
    await expectResource(live.id).toMatchObject({ publishedVersionId: null })
  })

  test("admin can schedule a live page to unpublish later", async ({
    editor,
  }) => {
    // Arrange
    const { page: live } = await seedPublishedPage({ siteId, userId: adminId })

    // Act
    await editor.open(siteId, live.id)
    await editor.openUnpublishModal()
    await editor.scheduleUnpublishFor(WEEK_FROM_NOW())

    // Assert
    await editor.expectScheduledUnpublishToast()
    await expectResource(live.id).toMatchObject({
      scheduledAction: ScheduledAction.Unpublish,
    })
  })

  test("admin can cancel a scheduled unpublish", async ({ editor }) => {
    // Arrange: a live page already scheduled to unpublish.
    const { page: live } = await seedPublishedPage({
      siteId,
      userId: adminId,
      scheduledAt: WEEK_FROM_NOW(),
      scheduledAction: ScheduledAction.Unpublish,
    })

    // Act: a scheduled page is locked for editing; the lock overlay exposes the
    // cancel action directly.
    await editor.open(siteId, live.id)
    await editor.cancelSchedule()

    // Assert
    await expectResource(live.id).toMatchObject({ scheduledAction: null })
  })

  test("a landing page with a live child cannot be unpublished", async ({
    editor,
  }) => {
    // Arrange: a folder whose index page is live, plus a live sibling child —
    // the child is what blocks unpublishing the landing page.
    const { folder } = await seedFolder({ siteId })
    const { page: indexPage } = await seedPublishedPage({
      siteId,
      userId: adminId,
      parentId: folder.id,
      resourceType: ResourceType.IndexPage,
    })
    await seedPublishedPage({ siteId, userId: adminId, parentId: folder.id })

    // Act + Assert
    await editor.open(siteId, indexPage.id)
    await editor.expectUnpublishBlockedByLiveChildren()
  })
})
