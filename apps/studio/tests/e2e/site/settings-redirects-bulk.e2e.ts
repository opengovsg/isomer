import { expect } from "@playwright/test"
import { roleTag, TEST_EMAILS } from "~e2e/helpers/auth"
import {
  expectLiveRedirectCount,
  expectRedirectDestination,
} from "~e2e/helpers/site.expect"
import { resetSiteRedirects, provisionE2ESite } from "~e2e/helpers/site.factory"
import { ensureUserOnboarded } from "~e2e/helpers/user.factory"
import { test } from "~e2e/test"
import { RoleType } from "~prisma/generated/generatedEnums"

const VALID_BULK_REDIRECTS_CSV = [
  "When someone visits,Redirect them to",
  "/bulk-one,/dest-one",
  "/bulk-two,/dest-two",
].join("\n")

const BULK_REDIRECT_COUNT = 2

let siteId: number

test.beforeAll(async () => {
  const site = await provisionE2ESite({ roles: [RoleType.Admin] })
  siteId = site.siteId
})

test.describe("admin", { tag: roleTag("admin") }, () => {
  test.beforeEach(async () => {
    await ensureUserOnboarded(TEST_EMAILS.admin)
    await resetSiteRedirects(siteId)
  })

  test("admin can bulk-upload redirects via CSV", async ({ site }) => {
    // Arrange
    await site.gotoSettingsSection(siteId, "redirects")

    // Act
    await site.bulkUploadRedirectsCsv(
      VALID_BULK_REDIRECTS_CSV,
      BULK_REDIRECT_COUNT,
    )

    // Assert
    await expectLiveRedirectCount(siteId).toBe(BULK_REDIRECT_COUNT)
    await expectRedirectDestination(siteId, "bulk-one").toBe("/dest-one")
    await expectRedirectDestination(siteId, "bulk-two").toBe("/dest-two")
    await expect(site.redirectPathText("/bulk-one")).toBeVisible()
    await expect(site.redirectPathText("/bulk-two")).toBeVisible()
  })
})
