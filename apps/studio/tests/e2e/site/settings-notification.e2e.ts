import { expect } from "@playwright/test"
import { roleTag, TEST_EMAILS } from "~e2e/helpers/auth"
import {
  expectSiteNotificationTitle,
  expectSiteNotificationType,
} from "~e2e/helpers/site.expect"
import {
  resetSiteNotification,
  provisionE2ESite,
} from "~e2e/helpers/site.factory"
import { ensureUserOnboarded } from "~e2e/helpers/user.factory"
import { test } from "~e2e/test"
import { RoleType } from "~prisma/generated/generatedEnums"

let siteId: number

test.beforeAll(async () => {
  const site = await provisionE2ESite({ roles: [RoleType.Admin] })
  siteId = site.siteId
})

test.describe("admin", { tag: roleTag("admin") }, () => {
  test.describe.configure({ mode: "serial" })

  test.beforeEach(async () => {
    await ensureUserOnboarded(TEST_EMAILS.admin)
    await resetSiteNotification(siteId)
  })

  test("admin can save a notification title", async ({ site }) => {
    const notificationTitle = "e2e test notification"

    // Arrange
    await site.gotoSettingsSection(siteId, "notification")
    await expect(site.notificationBannerToggle()).toBeVisible()

    // Act
    await site.enableNotificationBanner()
    await site.expectNotificationTitleFieldVisible()
    await site.fillNotificationTitle(notificationTitle)
    await site.clickPublish()
    await site.expectChangesPublishedToast()

    // Assert
    await expectSiteNotificationTitle(siteId).toBe(notificationTitle)
    await site.reloadSettingsSection("notification")
    await expect(site.notificationBannerToggle()).toBeChecked()
    await expect(site.notificationTitleField()).toHaveValue(notificationTitle)
  })

  test("admin can disable and remove a published notification", async ({
    site,
  }) => {
    const notificationTitle = "e2e removable notification"

    // Arrange: publish a notification first
    await site.gotoSettingsSection(siteId, "notification")
    await site.enableNotificationBanner()
    await site.expectNotificationTitleFieldVisible()
    await site.fillNotificationTitle(notificationTitle)
    await site.clickPublish()
    await site.expectChangesPublishedToast()
    await expectSiteNotificationTitle(siteId).toBe(notificationTitle)

    // Act
    await site.disableNotificationBanner()
    await site.clickPublish()
    await site.expectChangesPublishedToast()

    // Assert
    await expectSiteNotificationTitle(siteId).toBeNull()
    await site.reloadSettingsSection("notification")
    await expect(site.notificationBannerToggle()).not.toBeChecked()
  })

  test("notification title enforces a 150 character limit", async ({
    site,
  }) => {
    // Arrange
    await site.gotoSettingsSection(siteId, "notification")
    await site.enableNotificationBanner()
    await site.expectNotificationTitleFieldVisible()

    // Act: the input has a native maxlength=150 (mirroring the schema's
    // own maxLength: 150), so typing/pasting more than that never reaches
    // the browser's value — it's truncated before the AJV validator (and
    // its "must NOT have more than 150 characters" message) ever sees it.
    await site.fillNotificationTitle("a".repeat(151))

    // Assert
    await expect(site.notificationTitleField()).toHaveValue("a".repeat(150))
    await expect(site.publishButton()).toBeEnabled()
  })

  test("notification content supports rich text formatting", async ({
    site,
  }) => {
    const notificationTitle = "e2e rich text notification"

    // Arrange
    await site.gotoSettingsSection(siteId, "notification")
    await site.enableNotificationBanner()
    await site.expectNotificationTitleFieldVisible()
    await site.fillNotificationTitle(notificationTitle)

    // Act
    await site.notificationContentEditor().click()
    await site.notificationContentEditor().fill("Important update")
    await site.notificationContentEditor().selectText()
    await site.notificationContentToolbarButton("Bold").click()
    await site.notificationContentToolbarButton("Italicise").click()
    await site.notificationContentToolbarButton("Underline").click()

    await site.clickPublish()
    await site.expectChangesPublishedToast()

    // Assert
    await site.reloadSettingsSection("notification")
    await expect(site.notificationContentEditor()).toContainText(
      "Important update",
    )
  })

  test("admin can publish an anti-scam banner and see it again after reload", async ({
    site,
  }) => {
    // Arrange
    await site.gotoSettingsSection(siteId, "notification")
    await site.enableNotificationBanner()
    await site.expectNotificationTitleFieldVisible()

    // Act
    await site.selectNotificationType("Anti-scam disclaimer")
    await site.expectNotificationTitleFieldHidden()
    await site.clickPublish()
    await site.expectChangesPublishedToast()

    // Assert
    await expectSiteNotificationType(siteId).toBe("antiscam")
    await expectSiteNotificationTitle(siteId).toBeFalsy()
    await site.reloadSettingsSection("notification")
    await expect(site.notificationBannerToggle()).toBeChecked()
    await expect(
      site.notificationTypeOption("Anti-scam disclaimer"),
    ).toBeChecked()
    await expect(site.notificationTitleField()).toBeHidden()
  })

  test("turning off the banner hides anti-scam type options", async ({
    site,
  }) => {
    // Arrange
    await site.gotoSettingsSection(siteId, "notification")
    await site.enableNotificationBanner()
    await site.selectNotificationType("Anti-scam disclaimer")
    await site.clickPublish()
    await site.expectChangesPublishedToast()

    // Act
    await site.disableNotificationBanner()

    // Assert
    await expect(site.notificationBannerToggle()).not.toBeChecked()
    await expect(
      site.notificationTypeOption("Anti-scam disclaimer"),
    ).toBeHidden()
  })
})
