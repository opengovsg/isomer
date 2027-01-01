import { expect } from "@playwright/test"
import { roleTag, TEST_EMAILS } from "~e2e/helpers/auth"
import { expectNavbarContains } from "~e2e/helpers/site.expect"
import {
  resetSiteNavbar,
  resetSiteNavbarAtMaxItems,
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
    await resetSiteNavbar(siteId)
  })

  test("admin can edit a navbar item label", async ({ site }) => {
    const updatedLabel = "E2E Nav Item"

    // Arrange
    await site.gotoSettingsSection(siteId, "navbar")

    // Act
    await site.editNavbarItemLabel("Expandable nav item", updatedLabel)
    await site.clickPublish()
    await site.expectChangesPublishedToast()

    // Assert
    await expectNavbarContains(siteId, updatedLabel).toBe(true)
    await site.reloadSettingsSection("navbar")
    await expect(site.navbarItemText(updatedLabel)).toBeVisible()
  })

  // NOTE: drag-and-drop reordering (and nesting an item as a sub-item, which
  // is also done by dragging one item onto another) is intentionally not
  // covered here. It's built on Atlaskit's native HTML5 Drag and Drop API
  // with custom pointer-based hitbox math, which isn't reliably driveable
  // via Playwright's synthetic events. The pure reducer logic is exhaustively
  // unit-tested in JsonFormsNavbarControl/__tests__/utils.test.ts instead.
  test("admin can add a navbar link and publish", async ({ site }) => {
    const newLinkLabel = "New E2E Link"

    // Arrange
    await site.gotoSettingsSection(siteId, "navbar")

    // Act
    await site.addNavbarLink(newLinkLabel, "example.com")
    await site.clickPublish()
    await site.expectChangesPublishedToast()

    // Assert
    await expect(site.navbarItemText(newLinkLabel)).toBeVisible()
    await expectNavbarContains(siteId, newLinkLabel).toBe(true)
  })

  test("admin can delete a published navbar link", async ({ site }) => {
    const newLinkLabel = "New E2E Link"

    // Arrange
    await site.gotoSettingsSection(siteId, "navbar")
    await site.addNavbarLink(newLinkLabel, "example.com")
    await site.clickPublish()
    await site.expectChangesPublishedToast()
    await expectNavbarContains(siteId, newLinkLabel).toBe(true)

    // Act
    await site.deleteNavbarLink(newLinkLabel)
    await site.clickPublish()
    await site.expectChangesPublishedToast()

    // Assert
    await expectNavbarContains(siteId, newLinkLabel).toBe(false)
  })

  test("admin can edit an existing sub-item", async ({ site }) => {
    const updatedSubItemLabel = "E2E Sub Item"

    // Arrange
    await site.gotoSettingsSection(siteId, "navbar")
    await site.navbarExpandItemButton("items.0").click()
    await expect(site.navbarItemText("PA's network one")).toBeVisible()

    // Act
    await site.editNavbarItemLabel("PA's network one", updatedSubItemLabel)
    await site.clickPublish()
    await site.expectChangesPublishedToast()

    // Assert
    await expectNavbarContains(siteId, updatedSubItemLabel).toBe(true)
  })

  test("admin can delete an existing sub-item", async ({ site }) => {
    const updatedSubItemLabel = "E2E Sub Item"

    // Arrange
    await site.gotoSettingsSection(siteId, "navbar")
    await site.navbarExpandItemButton("items.0").click()
    await site.editNavbarItemLabel("PA's network one", updatedSubItemLabel)
    await site.clickPublish()
    await site.expectChangesPublishedToast()

    // Act
    await site.navbarExpandItemButton("items.0").click()
    await site.deleteNavbarLink(updatedSubItemLabel)
    await site.clickPublish()
    await site.expectChangesPublishedToast()

    // Assert
    await expectNavbarContains(siteId, updatedSubItemLabel).toBe(false)
  })

  test("empty menu item label is rejected", async ({ site }) => {
    // Arrange
    await site.gotoSettingsSection(siteId, "navbar")
    await site.navbarItemText("Expandable nav item").click()

    // Act
    await site.fillNavbarMenuItemLabel("")

    // Assert
    await expect(site.navbarMenuItemLabelEmptyError()).toBeVisible()
    await site.backToNavigationBarButton().click()
    await expect(site.publishButton()).toBeDisabled()
  })

  test("can add links at the first-level cap but cannot publish over the limit", async ({
    site,
  }) => {
    await resetSiteNavbarAtMaxItems(siteId)

    // Arrange
    await site.gotoSettingsSection(siteId, "navbar")
    await expect(site.navbarLinksCountText()).toHaveText(
      "8/8 first-level links added",
    )
    await expect(site.addNavbarLinkButton()).toBeEnabled()

    // Valid edit first — invalid nine-item state is not synced to preview, so
    // Publish would stay disabled from !isDirty alone without this step.
    await site.editNavbarItemLabel("Max item 1", "Max item 1 edited")
    await expect(site.publishButton()).toBeEnabled()

    // Act — ninth first-level link is allowed in the editor; publish is blocked.
    await site.addNavbarLink("Ninth top-level link", "example.com/ninth")

    // Assert
    await expect(site.navbarLinksCountText()).toHaveText(
      "9/8 first-level links added",
    )
    await expect(site.navbarFirstLevelOverLimitWarning()).toBeVisible()
    await expect(site.publishButton()).toBeDisabled()
  })

  test("admin can configure Call-to-Action with mobile pinning and publish", async ({
    site,
  }) => {
    // Arrange
    await site.gotoSettingsSection(siteId, "navbar")
    await site.navbarCustomiseTab().click()

    // Act
    await site.ctaToggle().click()
    await site.ctaButtonTextField().fill("Apply now")
    await site.setLinkDestinationExternal("example.com/apply")
    await site.ctaPinOnMobileToggle().click()
    await site.clickPublish()
    await site.expectChangesPublishedToast()

    // Assert
    await expectNavbarContains(siteId, "Apply now").toBe(true)
    await expectNavbarContains(siteId, "isPinnedOnMobile").toBe(true)
  })

  test("admin can configure utility links and publish", async ({ site }) => {
    // Arrange
    await site.gotoSettingsSection(siteId, "navbar")
    await site.navbarCustomiseTab().click()

    // Act
    await site.utilityLinksToggle().click()
    await site.addUtilityItemButton().click()
    // Add opens the nested drawer immediately (setSelectedIndex).
    await site.utilityItemNameField().fill("Login")
    await site.setLinkDestinationExternal("example.com/login")
    await site.nestedDrawerBackButton().click()
    await site.clickPublish()
    await site.expectChangesPublishedToast()

    // Assert
    await expectNavbarContains(siteId, "Login").toBe(true)
  })
})
