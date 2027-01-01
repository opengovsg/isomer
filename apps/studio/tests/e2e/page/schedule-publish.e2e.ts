import { TEST_EMAILS, roleTag } from "~e2e/helpers/auth"
import {
  expectResourceScheduledAt,
  expectResourceScheduledAtChangesAfter,
  expectResourceScheduledBy,
} from "~e2e/helpers/resource.expect"
import { seedFolderWithPage } from "~e2e/helpers/resource.factory"
import { provisionE2ESite } from "~e2e/helpers/site.factory"
import { ensureUserOnboarded } from "~e2e/helpers/user.factory"
import { test } from "~e2e/test"
import { RoleType } from "~prisma/generated/generatedEnums"

const DEFAULT_PAGE_TITLE = "E2E Seed Page"

// TimeSelect hides times earlier than the schedule lead time. Pin SGT so the
// frozen instant below is early morning and both 9:00 AM and 5:00 PM stay open.
test.use({ timezoneId: "Asia/Singapore" })

const SCHEDULE_TEST_FROZEN_TIME = new Date("2099-01-01T00:01:00+08:00")

let siteId: number

test.beforeAll(async () => {
  const site = await provisionE2ESite({
    roles: [RoleType.Publisher, RoleType.Editor],
  })
  siteId = site.siteId
})

test.describe("publisher", { tag: roleTag("publisher") }, () => {
  test.beforeEach(async () => {
    await ensureUserOnboarded(TEST_EMAILS.publisher)
  })

  test("publisher can schedule publish, see dashboard badge, cancel, and clear DB schedule", async ({
    page,
    editor,
    dashboard,
  }) => {
    // Arrange. Install the clock before navigation: installing into an
    // already-open page races in-flight frames and throws reading 'controller'.
    const { folder, page: seededPage } = await seedFolderWithPage({ siteId })
    await page.clock.install({ time: SCHEDULE_TEST_FROZEN_TIME })

    // Act
    await editor.open(siteId, seededPage.id)

    await editor.openScheduleModal()
    await editor.schedulePublishForToday()
    await editor.expectScheduledSuccessfully()
    await editor.expectCancelScheduleVisible()
    await expectResourceScheduledAt(seededPage.id).not.toBeNull()
    await expectResourceScheduledBy(seededPage.id).not.toBeNull()

    await dashboard.gotoFolder(siteId, folder.id)
    await dashboard.expectScheduledBadge(DEFAULT_PAGE_TITLE)

    await editor.open(siteId, seededPage.id)
    await editor.cancelSchedule()
    await editor.expectPublishButtonVisible()

    // Assert
    await expectResourceScheduledAt(seededPage.id).toBeNull()
    await expectResourceScheduledBy(seededPage.id).toBeNull()
  })

  test("publisher can reschedule a scheduled publish to a different time", async ({
    page,
    editor,
  }) => {
    // Arrange. With the file-level SGT timezone pinned above, the frozen
    // instant is early morning so both TimeSelect slots below stay visible.
    const { page: seededPage } = await seedFolderWithPage({ siteId })
    await page.clock.install({ time: SCHEDULE_TEST_FROZEN_TIME })

    // Act: schedule for the 5:00 PM slot
    await editor.open(siteId, seededPage.id)
    await editor.openScheduleModal()
    await editor.schedulePublishForToday("5:00 PM")
    await editor.expectScheduledSuccessfully("5:00 PM")
    await expectResourceScheduledAt(seededPage.id).not.toBeNull()

    // Act: cancel and reschedule to a different (earlier) slot.
    // Wait for the cancel's DB write (and its readPage refetch) to fully
    // settle before reopening — otherwise a query invalidation mid-way can
    // remount PublishButton's Suspense boundary and silently close the modal
    // this test just opened.
    await expectResourceScheduledAtChangesAfter(seededPage.id, async () => {
      await editor.cancelSchedule()
      await expectResourceScheduledAt(seededPage.id).toBeNull()
      await editor.openScheduleModal()
      await editor.schedulePublishForToday("9:00 AM")
      await editor.expectScheduledSuccessfully("9:00 AM")
    })
  })

  test("scheduled status survives reload and blocks further editing", async ({
    page,
    editor,
  }) => {
    // Arrange
    const { page: seededPage } = await seedFolderWithPage({ siteId })
    await page.clock.install({ time: SCHEDULE_TEST_FROZEN_TIME })

    // Act
    await editor.open(siteId, seededPage.id)
    await editor.openScheduleModal()
    await editor.schedulePublishForToday()
    await editor.expectScheduledSuccessfully()
    await editor.reload()

    // Assert
    await editor.expectCancelScheduleVisible()
    await editor.expectScheduledEditingRestrictionBanner()
    await expectResourceScheduledAt(seededPage.id).not.toBeNull()
  })
})

test.describe("editor", { tag: roleTag("editor") }, () => {
  test.beforeEach(async () => {
    await ensureUserOnboarded(TEST_EMAILS.editor)
  })

  test("editor sees disabled publish and schedule controls on the page editor", async ({
    editor,
  }) => {
    // Arrange
    const { page: seededPage } = await seedFolderWithPage({ siteId })

    // Act
    await editor.open(siteId, seededPage.id)

    // Assert
    await editor.expectPublishButtonDisabled()
    await editor.expectScheduleOptionsDisabled()
  })
})
