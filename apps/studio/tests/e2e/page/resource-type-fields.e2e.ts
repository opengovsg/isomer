import crypto from "crypto"
import { roleTag, TEST_EMAILS } from "~e2e/helpers/auth"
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

// PAGE_EDITOR_E2E_SPEC.md item 3.2 — smoke-level check that each
// resource-type's editor loads a field/control that doesn't appear on other
// types. One test per row; Collection Page and Collection Link are
// intentionally omitted (already covered by
// `collection/edit-collection-page.e2e.ts` and
// `collection/edit-collection-link.e2e.ts`).

let siteId: number

test.beforeAll(async () => {
  const site = await provisionE2ESite({ roles: [RoleType.Admin] })
  siteId = site.siteId
})

test.describe("admin", { tag: roleTag("admin") }, () => {
  test.beforeEach(async () => {
    await ensureUserOnboarded(TEST_EMAILS.admin)
  })

  test("Standard/Content page's metadata drawer shows the Page summary field", async ({
    editor,
  }) => {
    // Arrange
    const { page: seededPage } = await seedRootPage({
      siteId,
      pageTitle: `E2E Content Type ${crypto.randomUUID().slice(0, 8)}`,
    })

    // Act
    await editor.open(siteId, seededPage.id)
    await editor.openMetaSettings()

    // Assert
    await editor.expectMetaSettingsFieldVisible("Page summary")
  })

  test("Article page's metadata drawer shows the Article summary field", async ({
    editor,
  }) => {
    // Arrange
    const { page: seededPage } = await seedArticlePage({
      siteId,
      pageTitle: `E2E Article Type ${crypto.randomUUID().slice(0, 8)}`,
    })

    // Act
    await editor.open(siteId, seededPage.id)
    await editor.openMetaSettings()

    // Assert
    await editor.expectMetaSettingsFieldVisible("Article summary")
  })

  test("Database page's Database block opens DatabaseEditorStateDrawer, distinct from the metadata drawer", async ({
    editor,
  }) => {
    // Arrange
    const { page: seededPage } = await seedDatabasePage({
      siteId,
      pageTitle: `E2E Database Type ${crypto.randomUUID().slice(0, 8)}`,
    })

    // Act
    await editor.open(siteId, seededPage.id)
    await editor.openBlockEditor("Database")

    // Assert
    await editor.expectDatabaseEditorOpen()
  })

  test("Homepage shows the homepage-only Hero banner fixed block", async ({
    editor,
  }) => {
    // Arrange
    const { rootPageId } = await seedHomepageHero({ siteId })

    // Act
    await editor.open(siteId, rootPageId)

    // Assert
    await editor.expectBlockPreview("Hero banner")
  })

  test("Folder Index page shows the Index-only siderail reorder control", async ({
    editor,
  }) => {
    // Arrange
    const { indexPage } = await seedFolderIndexPage({
      siteId,
      folderTitle: `E2E Folder Index ${crypto.randomUUID().slice(0, 8)}`,
    })

    // Act
    await editor.open(siteId, indexPage.id)

    // Assert
    await editor.expectReorderSiderailVisible()
  })

  test("Collection Index page's drawer shows only the Summary field", async ({
    collection,
  }) => {
    // Arrange
    const { indexPage } = await seedCollection({
      siteId,
      collectionTitle: `E2E Collection Index ${crypto.randomUUID().slice(0, 8)}`,
    })

    // Act
    await collection.gotoIndex(siteId, indexPage.id)
    await collection.openCollectionDisplay()

    // Assert
    await collection.expectCollectionSummaryFieldVisible()
  })
})
