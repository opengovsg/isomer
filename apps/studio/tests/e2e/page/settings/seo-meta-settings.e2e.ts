import crypto from "crypto"
import { fileURLToPath } from "url"
import { roleTag, TEST_EMAILS } from "~e2e/helpers/auth"
import {
  mockAssetUploadRoutes,
  mockPresignedPutUrl,
} from "~e2e/helpers/network"
import {
  seedArticlePage,
  seedCollection,
  seedDatabasePage,
  seedFolderIndexPage,
  seedHomepageHero,
  seedRootPage,
} from "~e2e/helpers/resource.factory"
import { provisionE2ESite } from "~e2e/helpers/site.factory"
import { ensureUserOnboarded } from "~e2e/helpers/user.factory"
import { test } from "~e2e/test"
import { RoleType } from "~prisma/generated/generatedEnums"

const LOGO_FIXTURE = fileURLToPath(
  new URL("../../helpers/e2e-logo.png", import.meta.url),
)
const LOGO_FILENAME = "e2e-logo.png"

let siteId: number

test.beforeAll(async () => {
  const site = await provisionE2ESite({ roles: [RoleType.Admin] })
  siteId = site.siteId
})

test.describe("admin", { tag: roleTag("admin") }, () => {
  test.beforeEach(async ({ page }) => {
    await mockAssetUploadRoutes(page)
    await mockPresignedPutUrl(page)
    await ensureUserOnboarded(TEST_EMAILS.admin)
  })

  test("Content layout: meta description, meta image, and noIndex persist after reload", async ({
    editor,
    seoSettings,
  }) => {
    // Arrange
    const description = `E2E SEO description ${crypto.randomUUID().slice(0, 8)}`
    const { page: seededPage } = await seedRootPage({
      siteId,
      pageTitle: `E2E SEO Content ${crypto.randomUUID().slice(0, 8)}`,
    })
    await editor.open(siteId, seededPage.id)
    await editor.openSeoSettings()
    await seoSettings.expectLoaded()

    // Act
    await seoSettings.fillMetaDescription(description)
    await seoSettings.uploadMetaImage(LOGO_FIXTURE)
    await seoSettings.expectMetaImageFilename(LOGO_FILENAME)
    await seoSettings.setNoIndex(true)
    await seoSettings.saveByBlur()
    await editor.reload()
    await editor.openSeoSettings()
    await seoSettings.expectLoaded()

    // Assert
    await seoSettings.expectMetaDescription(description)
    await seoSettings.expectMetaImageFilename(LOGO_FILENAME)
    await seoSettings.expectNoIndex(true)
  })

  const LAYOUT_CASES = [
    {
      name: "Article",
      seed: async () => {
        const { page: seededPage } = await seedArticlePage({
          siteId,
          pageTitle: `E2E SEO Article ${crypto.randomUUID().slice(0, 8)}`,
        })
        return seededPage.id
      },
    },
    {
      name: "Index",
      seed: async () => {
        const { indexPage } = await seedFolderIndexPage({
          siteId,
          folderTitle: `E2E SEO Index ${crypto.randomUUID().slice(0, 8)}`,
        })
        return indexPage.id
      },
    },
    {
      name: "Database",
      seed: async () => {
        const { page: seededPage } = await seedDatabasePage({
          siteId,
          pageTitle: `E2E SEO Database ${crypto.randomUUID().slice(0, 8)}`,
        })
        return seededPage.id
      },
    },
    {
      name: "Homepage",
      seed: async () => {
        const { rootPageId } = await seedHomepageHero({ siteId })
        return rootPageId
      },
    },
    {
      name: "Collection Index",
      seed: async () => {
        const { indexPage } = await seedCollection({
          siteId,
          collectionTitle: `E2E SEO Collection ${crypto.randomUUID().slice(0, 8)}`,
        })
        return indexPage.id
      },
    },
  ] as const

  for (const { name, seed } of LAYOUT_CASES) {
    test(`${name} layout: meta description persists after reload`, async ({
      editor,
      seoSettings,
    }) => {
      // Arrange
      const description = `E2E SEO ${name} ${crypto.randomUUID().slice(0, 8)}`
      const pageId = await seed()
      await editor.open(siteId, pageId)
      await editor.openSeoSettings()
      await seoSettings.expectLoaded()

      // Act
      await seoSettings.fillMetaDescription(description)
      await seoSettings.saveByBlur()
      await editor.reload()
      await editor.openSeoSettings()
      await seoSettings.expectLoaded()

      // Assert
      await seoSettings.expectMetaDescription(description)
    })
  }
})
