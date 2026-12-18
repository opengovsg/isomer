import crypto from "crypto"
import { TEST_EMAILS, roleTag } from "~e2e/helpers/auth"
import { expectResourceId } from "~e2e/helpers/resource.expect"
import {
  seedCollectionWithLink,
  seedCollectionWithPage,
  seedFolderWithPage,
  seedRootCollection,
  seedRootPage,
} from "~e2e/helpers/resource.factory"
import { provisionE2ESite } from "~e2e/helpers/site.factory"
import { ensureUserOnboarded } from "~e2e/helpers/user.factory"
import { test } from "~e2e/test"
import { RoleType } from "~prisma/generated/generatedEnums"

let siteId: number

test.beforeAll(async () => {
  const site = await provisionE2ESite({
    roles: [RoleType.Admin, RoleType.Editor],
  })
  siteId = site.siteId
})

test.describe("admin", { tag: roleTag("admin") }, () => {
  test.beforeEach(async () => {
    await ensureUserOnboarded(TEST_EMAILS.admin)
  })

  test("admin can delete a page inside a folder", async ({ dashboard }) => {
    // Arrange
    const pageTitle = `Delete Page ${crypto.randomUUID().slice(0, 8)}`
    const { folder, page: seededPage } = await seedFolderWithPage({
      siteId,
      pageTitle,
    })

    // Act
    await dashboard.gotoFolder(siteId, folder.id)
    await dashboard.openResourceMenu(pageTitle)
    await dashboard.clickDelete()
    await dashboard.confirmDeleteResource("page", { title: pageTitle })

    // Assert
    await expectResourceId(seededPage.id).toBeNull()
    await dashboard.expectResourceLinkHidden(pageTitle)
  })

  test("admin can delete a folder and its child pages", async ({
    dashboard,
  }) => {
    // Arrange
    const folderTitle = `Delete Folder ${crypto.randomUUID().slice(0, 8)}`
    const { folder, page: childPage } = await seedFolderWithPage({
      siteId,
      folderTitle,
    })

    // Act
    await dashboard.gotoSite(siteId)
    await dashboard.openResourceMenu(folderTitle)
    await dashboard.clickDelete()
    await dashboard.confirmDeleteResource("folder", { title: folderTitle })

    // Assert
    await expectResourceId(folder.id).toBeNull()
    await expectResourceId(childPage.id).toBeNull()
    await dashboard.expectResourceLinkHidden(folderTitle)
  })

  test("admin can delete a collection and its pages", async ({ dashboard }) => {
    // Arrange
    const collectionTitle = `Delete Collection ${crypto.randomUUID().slice(0, 8)}`
    const { collection, collectionPage } = await seedCollectionWithPage({
      siteId,
      collectionTitle,
    })

    // Act
    await dashboard.gotoSite(siteId)
    await dashboard.openResourceMenu(collectionTitle)
    await dashboard.clickDelete()
    await dashboard.confirmDeleteResource("collection", {
      title: collectionTitle,
    })

    // Assert
    await expectResourceId(collection.id).toBeNull()
    await expectResourceId(collectionPage.id).toBeNull()
    await dashboard.expectResourceLinkHidden(collectionTitle)
  })

  test("admin can delete a collection page item", async ({ dashboard }) => {
    // Arrange
    const pageTitle = `Delete Col Page ${crypto.randomUUID().slice(0, 8)}`
    const { collection, collectionPage } = await seedCollectionWithPage({
      siteId,
      pageTitle,
    })

    // Act
    await dashboard.gotoCollection(siteId, collection.id)
    await dashboard.openResourceMenu(pageTitle)
    await dashboard.clickDelete()
    await dashboard.confirmDeleteResource("page", { title: pageTitle })

    // Assert
    await expectResourceId(collectionPage.id).toBeNull()
    await expectResourceId(collection.id).not.toBeNull()
    await dashboard.expectResourceLinkHidden(pageTitle)
  })

  test("admin can delete a collection link item", async ({ dashboard }) => {
    // Arrange
    const linkTitle = `Delete Col Link ${crypto.randomUUID().slice(0, 8)}`
    const { collection, collectionLink } = await seedCollectionWithLink({
      siteId,
      linkTitle,
    })

    // Act
    await dashboard.gotoCollection(siteId, collection.id)
    await dashboard.openResourceMenu(linkTitle)
    await dashboard.clickDelete()
    await dashboard.confirmDeleteResource("page", { title: linkTitle })

    // Assert
    await expectResourceId(collectionLink.id).toBeNull()
    await expectResourceId(collection.id).not.toBeNull()
    await dashboard.expectResourceLinkHidden(linkTitle)
  })

  test("admin can cancel delete and keep the resource in the DB", async ({
    dashboard,
  }) => {
    // Arrange
    const pageTitle = `Cancel Delete ${crypto.randomUUID().slice(0, 8)}`
    const { page: seededPage } = await seedRootPage({ siteId, pageTitle })

    // Act
    await dashboard.gotoSite(siteId)
    await dashboard.openResourceMenu(pageTitle)
    await dashboard.clickDelete()
    await dashboard.cancelDeleteResource("page", { title: pageTitle })

    // Assert
    await expectResourceId(seededPage.id).not.toBeNull()
    await dashboard.expectResourceLinkVisible(pageTitle)
  })
})

test.describe("editor", { tag: roleTag("editor") }, () => {
  test.beforeEach(async () => {
    await ensureUserOnboarded(TEST_EMAILS.editor)
  })

  test("editor cannot delete a root-level page when the menu disables delete", async ({
    dashboard,
  }) => {
    // Arrange
    const pageTitle = `Root Delete Gate ${crypto.randomUUID().slice(0, 8)}`
    await seedRootPage({ siteId, pageTitle })

    // Act
    await dashboard.gotoSite(siteId)
    await dashboard.openResourceMenu(pageTitle)

    // Assert
    await dashboard.expectDeleteMenuDisabled()
  })

  test("editor cannot delete a root-level folder when the menu disables delete", async ({
    dashboard,
  }) => {
    // Arrange
    const folderTitle = `Root Folder Delete Gate ${crypto.randomUUID().slice(0, 8)}`
    const { folder } = await seedFolderWithPage({
      siteId,
      folderTitle,
      pageTitle: `Child ${crypto.randomUUID().slice(0, 8)}`,
    })

    // Act
    await dashboard.gotoSite(siteId)
    await dashboard.openResourceMenu(folderTitle)

    // Assert
    await dashboard.expectDeleteMenuDisabled()
    await expectResourceId(folder.id).not.toBeNull()
  })

  test("editor cannot delete a root-level collection when the menu disables delete", async ({
    dashboard,
  }) => {
    // Arrange
    const collectionTitle = `Root Collection Delete Gate ${crypto.randomUUID().slice(0, 8)}`
    const { collection } = await seedRootCollection({
      siteId,
      collectionTitle,
    })

    // Act
    await dashboard.gotoSite(siteId)
    await dashboard.openResourceMenu(collectionTitle)

    // Assert
    await dashboard.expectDeleteMenuDisabled()
    await expectResourceId(collection.id).not.toBeNull()
  })
})
