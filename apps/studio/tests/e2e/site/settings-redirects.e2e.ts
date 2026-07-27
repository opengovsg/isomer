import { expect } from "@playwright/test"
import crypto from "crypto"
import { roleTag, TEST_EMAILS } from "~e2e/helpers/auth"
import {
  expectLiveRedirectCount,
  expectRedirectDeleted,
  expectRedirectDestination,
} from "~e2e/helpers/site.expect"
import { resetSiteRedirects, provisionE2ESite } from "~e2e/helpers/site.factory"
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
    await resetSiteRedirects(siteId)
  })

  test("admin can create a redirect", async ({ site }) => {
    const source = `e2e-${crypto.randomUUID().slice(0, 8)}`
    const destination = "/new-destination"

    // Arrange
    await site.gotoSettingsSection(siteId, "redirects")

    // Act
    await site.addRedirect(source, destination)
    await site.expectChangesPublishedToast()

    // Assert
    await expectRedirectDestination(siteId, source).toBe(destination)
    await expect(site.redirectPathText(`/${source}`)).toBeVisible()
  })

  test("admin can delete a redirect", async ({ site }) => {
    const source = `e2e-${crypto.randomUUID().slice(0, 8)}`
    const destination = "/new-destination"

    // Arrange
    await site.gotoSettingsSection(siteId, "redirects")
    await site.addRedirect(source, destination)
    await site.expectChangesPublishedToast()

    // Act
    await site.deleteRedirect(source)
    await site.expectChangesPublishedToast()

    // Assert
    await expectRedirectDeleted(siteId, source).toBe(true)
    await site.reloadSettingsSection("redirects")
    await expect(site.deleteRedirectButton(source)).not.toBeVisible()
  })

  test("admin can cancel deleting a redirect", async ({ site }) => {
    const source = `e2e-${crypto.randomUUID().slice(0, 8)}`
    const destination = "/kept-destination"

    // Arrange
    await site.gotoSettingsSection(siteId, "redirects")
    await site.addRedirect(source, destination)
    await site.expectChangesPublishedToast()

    // Act
    await site.cancelDeleteRedirect(source)

    // Assert
    await expectRedirectDestination(siteId, source).toBe(destination)
    await expectLiveRedirectCount(siteId).toBe(1)
    await expect(site.redirectPathText(`/${source}`)).toBeVisible()
  })
})
