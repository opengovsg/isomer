import type { Locator } from "@playwright/test"
import { expect } from "@playwright/test"
import { TEST_EMAILS, roleTag } from "~e2e/helpers/auth"
import { provisionE2ESite } from "~e2e/helpers/site.factory"
import { ensureUserOnboarded } from "~e2e/helpers/user.factory"
import { test } from "~e2e/test"
import { RoleType } from "~prisma/generated/generatedEnums"

import {
  ALL_SETTINGS_SECTIONS,
  type SitePO,
  type SettingsSection,
} from "./site-settings.po"

const SECTION_VISIBLE_ELEMENT: Record<
  SettingsSection,
  (site: SitePO) => Locator
> = {
  agency: (site) => site.siteNameField(),
  colours: (site) => site.mainBrandColourField(),
  footer: (site) => site.footerLinkButton("About us"),
  integrations: (site) => site.gtmIdField(),
  logo: (site) => site.logoUploadGroup(),
  navbar: (site) => site.navbarItemText("Expandable nav item"),
  notification: (site) => site.notificationBannerToggle(),
  redirects: (site) => site.redirectSourceField(),
}

let siteId: number

test.beforeAll(async () => {
  const site = await provisionE2ESite({ roles: [RoleType.Admin] })
  siteId = site.siteId
})

test.describe("admin", { tag: roleTag("admin") }, () => {
  test.beforeEach(async () => {
    await ensureUserOnboarded(TEST_EMAILS.admin)
  })

  // Agency is the landing section, so there is no side-nav hop to it.
  test("admin can open agency settings via the side nav", async ({ site }) => {
    // Arrange / Act
    await site.gotoSettingsSection(siteId, "agency")

    // Assert
    await expect(SECTION_VISIBLE_ELEMENT.agency(site)).toBeVisible()
  })

  for (const section of ALL_SETTINGS_SECTIONS.filter((s) => s !== "agency")) {
    test(`admin can open ${section} settings via the side nav`, async ({
      site,
    }) => {
      // Arrange
      await site.gotoSettingsSection(siteId, "agency")

      // Act
      await site.openSettingsSection(section)

      // Assert
      await expect(SECTION_VISIBLE_ELEMENT[section](site)).toBeVisible()
    })
  }
})
