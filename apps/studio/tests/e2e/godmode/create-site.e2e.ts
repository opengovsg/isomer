import { expect } from "@playwright/test"
import crypto from "crypto"
import { roleTag, TEST_EMAILS } from "~e2e/helpers/auth"
import { mockTrpcMutationError } from "~e2e/helpers/network"
import { expectResourceByTitleMatches } from "~e2e/helpers/resource.expect"
import {
  expectFooterContains,
  expectNavbarContains,
  expectSiteName,
  expectSiteThemeBrandColour,
} from "~e2e/helpers/site.expect"
import { ensureUserOnboarded } from "~e2e/helpers/user.factory"
import { test } from "~e2e/test"

const DEFAULT_THEME_BRAND = "#00405f"

test.describe("core", { tag: roleTag("core") }, () => {
  test.beforeEach(async () => {
    await ensureUserOnboarded(TEST_EMAILS.core)
  })

  test("core admin can create a site", async ({ godmode, dashboard }) => {
    const siteName = `E2E Godmode Site ${crypto.randomUUID().slice(0, 8)}`

    // Arrange
    await godmode.gotoCreateSite()

    // Act
    await godmode.fillSiteName(siteName)
    await godmode.clickCreateSite()

    // Assert
    await godmode.expectSiteCreatedToast(siteName)
    const siteId = await godmode.expectRedirectToCreatedSite()
    expect(siteId).toBeGreaterThan(0)
    await expectSiteName(siteId, siteName)
    await expectSiteThemeBrandColour(siteId, DEFAULT_THEME_BRAND)
    await expectNavbarContains(siteId, "Expandable nav item")
    await expectFooterContains(siteId, "About us")

    await expectResourceByTitleMatches(
      { siteId, title: "Home" },
      {
        type: "RootPage",
        state: "Published",
      },
    )

    await expectResourceByTitleMatches(
      { siteId, title: "Search" },
      {
        type: "Page",
        state: "Published",
      },
    )

    await dashboard.expectCreateButtonVisible()
    await dashboard.expectHomepageRowVisible()
  })

  test("core admin can retry after a failed site creation", async ({
    page,
    godmode,
  }) => {
    const siteName = `E2E Godmode Retry ${crypto.randomUUID().slice(0, 8)}`

    // Arrange
    await mockTrpcMutationError(page, "site.create", {
      message: "Site creation is temporarily unavailable",
      times: 1,
    })
    await godmode.gotoCreateSite()
    await godmode.fillSiteName(siteName)

    // Act
    await godmode.clickCreateSite()

    // Assert
    await godmode.expectCreateSiteFailedToast()
    await expect(godmode.siteNameInput()).toHaveValue(siteName)

    // Act — retry hits the real mutation
    await godmode.clickCreateSite()

    // Assert
    await godmode.expectSiteCreatedToast(siteName)
    const siteId = await godmode.expectRedirectToCreatedSite()
    expect(siteId).toBeGreaterThan(0)
    await expectSiteName(siteId, siteName)
  })
})
