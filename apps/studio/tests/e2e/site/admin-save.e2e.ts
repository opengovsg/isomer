import { expect } from "@playwright/test"
import crypto from "crypto"
import { TEST_EMAILS, roleTag } from "~e2e/helpers/auth"
import { mockTrpcMutationError } from "~e2e/helpers/network"
import {
  expectFooterContains,
  expectNavbarContains,
  expectSiteConfigSiteName,
  expectSiteThemeBrandColour,
} from "~e2e/helpers/site.expect"
import {
  resetSiteAgencySettings,
  resetSiteFooter,
  resetSiteNavbar,
  resetSiteTheme,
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

test.describe("core", { tag: roleTag("core") }, () => {
  test.describe.configure({ mode: "serial" })
  test.beforeEach(async () => {
    await ensureUserOnboarded(TEST_EMAILS.core)
    await resetSiteAgencySettings(siteId, siteName)
    await resetSiteTheme(siteId)
    await resetSiteNavbar(siteId)
    await resetSiteFooter(siteId)
  })

  test("core admin can save valid config, theme, navbar, and footer JSON", async ({
    siteAdmin,
  }) => {
    const updatedSiteName = `Admin JSON ${crypto.randomUUID().slice(0, 8)}`
    const brandColour = "#123456"
    const navbarLabel = `Admin nav ${crypto.randomUUID().slice(0, 8)}`
    const footerLabel = `Admin footer ${crypto.randomUUID().slice(0, 8)}`

    // Arrange
    await siteAdmin.goto(siteId)
    await expect(siteAdmin.saveButton()).toBeDisabled()

    const config = await siteAdmin.readJsonField<{ siteName?: string }>(
      "config",
    )
    const theme = await siteAdmin.readJsonField<{
      colors?: { brand?: { canvas?: { inverse?: string } } }
    }>("theme")
    const navbar = await siteAdmin.readJsonField<{
      items?: { name?: string }[]
    }>("navbar")
    const footer = await siteAdmin.readJsonField<{
      siteNavItems?: { title?: string }[]
    }>("footer")

    config.siteName = updatedSiteName
    if (theme.colors?.brand?.canvas) {
      theme.colors.brand.canvas.inverse = brandColour
    }
    if (navbar.items?.[0]) {
      navbar.items[0].name = navbarLabel
    }
    if (footer.siteNavItems?.[0]) {
      footer.siteNavItems[0].title = footerLabel
    }

    // Act
    await siteAdmin.fillJsonField("config", JSON.stringify(config, null, 2))
    await siteAdmin.fillJsonField("theme", JSON.stringify(theme, null, 2))
    await siteAdmin.fillJsonField("navbar", JSON.stringify(navbar, null, 2))
    await siteAdmin.fillJsonField("footer", JSON.stringify(footer, null, 2))
    await expect(siteAdmin.saveButton()).toBeEnabled()
    await siteAdmin.clickSave()

    // Assert
    await siteAdmin.expectSavedToast()
    await expect(siteAdmin.saveButton()).toBeDisabled()
    await expectSiteConfigSiteName(siteId).toBe(updatedSiteName)
    await expectSiteThemeBrandColour(siteId).toBe(brandColour)
    await expectNavbarContains(siteId, navbarLabel).toBe(true)
    await expectFooterContains(siteId, footerLabel).toBe(true)

    await siteAdmin.reload()
    await expect(siteAdmin.jsonField("config")).toHaveValue(
      new RegExp(updatedSiteName),
    )
    await expect(siteAdmin.jsonField("theme")).toHaveValue(
      new RegExp(brandColour),
    )
    await expect(siteAdmin.jsonField("navbar")).toHaveValue(
      new RegExp(navbarLabel),
    )
    await expect(siteAdmin.jsonField("footer")).toHaveValue(
      new RegExp(footerLabel),
    )
  })

  test("missing JSON prevents saving", async ({ siteAdmin }) => {
    // Arrange
    await siteAdmin.goto(siteId)

    // Act
    await siteAdmin.fillJsonField("navbar", "")
    await siteAdmin.clickSave()

    // Assert
    await siteAdmin.expectFieldError("Site navbar must be present")
    await expectNavbarContains(siteId, "Expandable nav item").toBe(true)
  })

  test("unsaved navigation prompts before leaving", async ({ siteAdmin }) => {
    const navbarLabel = `Unsaved nav ${crypto.randomUUID().slice(0, 8)}`

    // Arrange
    await siteAdmin.goto(siteId)
    const navbar = await siteAdmin.readJsonField<{
      items?: { name?: string }[]
    }>("navbar")
    if (navbar.items?.[0]) {
      navbar.items[0].name = navbarLabel
    }
    await siteAdmin.fillJsonField("navbar", JSON.stringify(navbar, null, 2))
    await expect(siteAdmin.saveButton()).toBeEnabled()

    // Act
    await siteAdmin.clickSiteContentNav()

    // Assert
    await siteAdmin.expectUnsavedChangesModal()
    await siteAdmin.clickGoBackToEditing()
    await expect(siteAdmin.jsonField("navbar")).toHaveValue(
      new RegExp(navbarLabel),
    )
  })

  test("retry after save failure works", async ({ page, siteAdmin }) => {
    const navbarLabel = `Retry nav ${crypto.randomUUID().slice(0, 8)}`

    // Arrange
    await siteAdmin.goto(siteId)
    const navbar = await siteAdmin.readJsonField<{
      items?: { name?: string }[]
    }>("navbar")
    if (navbar.items?.[0]) {
      navbar.items[0].name = navbarLabel
    }
    await siteAdmin.fillJsonField("navbar", JSON.stringify(navbar, null, 2))
    await mockTrpcMutationError(page, "site.setSiteConfigByAdmin", {
      message: "Failed to persist site config",
      times: 1,
    })

    // Act
    await siteAdmin.clickSave()

    // Assert
    await siteAdmin.expectSaveErrorToast()
    await expect(siteAdmin.saveButton()).toBeEnabled()

    // Act — retry hits the real mutation
    await siteAdmin.clickSave()

    // Assert
    await siteAdmin.expectSavedToast()
    await expectNavbarContains(siteId, navbarLabel).toBe(true)
  })

  test("leaving with unsaved changes discards edits", async ({
    siteAdmin,
    dashboard,
  }) => {
    const savedLabel = `Saved nav ${crypto.randomUUID().slice(0, 8)}`

    // Arrange
    await siteAdmin.goto(siteId)
    const navbar = await siteAdmin.readJsonField<{
      items?: { name?: string }[]
    }>("navbar")
    if (navbar.items?.[0]) {
      navbar.items[0].name = savedLabel
    }
    await siteAdmin.fillJsonField("navbar", JSON.stringify(navbar, null, 2))
    await siteAdmin.clickSave()
    await siteAdmin.expectSavedToast()

    // Act
    await siteAdmin.fillJsonField(
      "navbar",
      JSON.stringify(
        { items: [{ name: "discarded", url: "/discarded" }] },
        null,
        2,
      ),
    )
    await expect(siteAdmin.saveButton()).toBeEnabled()
    await siteAdmin.clickSiteContentNav()
    await siteAdmin.expectUnsavedChangesModal()
    await siteAdmin.clickLeavePage()

    // Assert
    await dashboard.expectHomepageRowVisible()
    await expectNavbarContains(siteId, savedLabel).toBe(true)
  })
})
