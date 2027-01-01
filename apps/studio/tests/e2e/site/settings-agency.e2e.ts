import { expect } from "@playwright/test"
import { TEST_EMAILS, roleTag } from "~e2e/helpers/auth"
import { expectSiteName } from "~e2e/helpers/site.expect"
import {
  resetSiteAgencySettings,
  provisionE2ESite,
} from "~e2e/helpers/site.factory"
import { ensureUserOnboarded } from "~e2e/helpers/user.factory"
import { test } from "~e2e/test"
import { RoleType } from "~prisma/generated/generatedEnums"

let siteId: number
let siteName: string

test.beforeAll(async () => {
  const site = await provisionE2ESite({
    roles: [RoleType.Admin],
  })
  siteId = site.siteId
  siteName = site.siteName
})

test.describe("admin", { tag: roleTag("admin") }, () => {
  test.beforeEach(async () => {
    await ensureUserOnboarded(TEST_EMAILS.admin)
    await resetSiteAgencySettings(siteId, siteName)
  })

  test("admin can update site name on the agency settings page", async ({
    site,
  }) => {
    const renamedSiteName = `E2E Site ${siteId} Renamed`

    // Arrange
    await site.gotoSettingsSection(siteId, "agency")
    await expect(site.siteNameField()).toBeVisible()

    // Act
    await site.fillSiteName(renamedSiteName)
    await site.clickPublish()
    await site.expectChangesPublishedToast()

    // Assert
    await expectSiteName(siteId).toBe(renamedSiteName)
    await site.reloadSettingsSection("agency")
    await expect(site.siteNameField()).toHaveValue(renamedSiteName)
  })

  test("whitespace-only site name is rejected", async ({ site }) => {
    // Arrange
    await site.gotoSettingsSection(siteId, "agency")

    // Act
    await site.fillSiteName("   ")

    // Assert
    await expect(site.siteNameEmptyValidationError()).toBeVisible()
    await expect(site.publishButton()).toBeDisabled()
    await expectSiteName(siteId).toBe(siteName)
  })

  test("agency owner field is read-only", async ({ site }) => {
    // Arrange / Act
    await site.gotoSettingsSection(siteId, "agency")

    // Assert
    await expect(site.agencyOwnerField()).toBeVisible()
    await expect(site.agencyOwnerField()).toBeDisabled()
  })
})
