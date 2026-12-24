import { expect, test } from "@playwright/test"
import crypto from "crypto"
import { fileURLToPath } from "url"
import { RoleType } from "~prisma/generated/generatedEnums"

import { TEST_EMAILS, roleTag } from "../fixtures/auth"
import { DashboardPO } from "../fixtures/dashboard.po"
import { mockAssetUploadRoutes, mockPresignedPutUrl } from "../fixtures/network"
import { getResourceByTitle } from "../fixtures/resource.db"
import { provisionE2ESite } from "../fixtures/site"
import { ensureUserOnboarded } from "../fixtures/user"

const getFixturePath = (name: string) =>
  fileURLToPath(
    new URL(
      `../../../src/features/document-import/__tests__/fixtures/${name}`,
      import.meta.url,
    ),
  )

test.describe("admin", { tag: roleTag("admin") }, () => {
  test("admin gets a plain text page from a Word document when the AI model rejects the test key", async ({
    page,
  }) => {
    test.setTimeout(90_000)
    // Arrange
    await ensureUserOnboarded(TEST_EMAILS.admin)
    const { siteId } = await provisionE2ESite({ roles: [RoleType.Admin] })
    await mockAssetUploadRoutes(page)
    await mockPresignedPutUrl(page)
    const title = `E2E document ${crypto.randomUUID().slice(0, 8)}`
    const dashboard = new DashboardPO(page)
    await dashboard.gotoSite(siteId)
    await dashboard.openCreateMenu()
    await dashboard.clickCreatePage()

    // Act
    await dashboard.fillPageFromDocumentWizard({
      title,
      documentPath: getFixturePath("garden-grant.docx"),
    })

    // Assert
    await expect(
      page.getByText("Check your page before you publish"),
    ).toBeVisible({ timeout: 60_000 })
    const preview = page.frameLocator("iframe").first()
    await expect(
      preview.getByText(/gather at least five residents/i),
    ).toBeVisible()
    await expect(preview.getByAltText("Residents planting herbs")).toHaveCount(
      1,
    )
    const created = await getResourceByTitle({ siteId, title })
    expect(created?.state).toBe("Draft")
  })

  test("admin gets the Chinese text from a PDF that needs a pdf.js character map", async ({
    page,
  }) => {
    test.setTimeout(90_000)
    // Arrange
    await ensureUserOnboarded(TEST_EMAILS.admin)
    const { siteId } = await provisionE2ESite({ roles: [RoleType.Admin] })
    await mockAssetUploadRoutes(page)
    await mockPresignedPutUrl(page)
    const dashboard = new DashboardPO(page)
    await dashboard.gotoSite(siteId)
    await dashboard.openCreateMenu()
    await dashboard.clickCreatePage()

    // Act
    await dashboard.fillPageFromDocumentWizard({
      title: `E2E PDF ${crypto.randomUUID().slice(0, 8)}`,
      documentPath: getFixturePath("chinese-and-jpeg2000.pdf"),
    })

    // Assert
    await expect(
      page.getByText("Check your page before you publish"),
    ).toBeVisible({ timeout: 60_000 })
    await expect(
      page.frameLocator("iframe").first().getByText("社区花园"),
    ).toBeVisible()
  })
})
