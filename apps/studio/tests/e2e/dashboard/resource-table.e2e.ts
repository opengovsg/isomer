import crypto from "crypto"
import { TEST_EMAILS, roleTag } from "~e2e/helpers/auth"
import { expectResource } from "~e2e/helpers/resource.expect"
import {
  seedFolder,
  seedPageInFolder,
  seedPagesInFolder,
} from "~e2e/helpers/resource.factory"
import { provisionE2ESite } from "~e2e/helpers/site.factory"
import { ensureUserOnboarded } from "~e2e/helpers/user.factory"
import { test } from "~e2e/test"
import { RoleType } from "~prisma/generated/generatedEnums"

let siteId: number

test.beforeAll(async () => {
  const site = await provisionE2ESite({ roles: [RoleType.Editor] })
  siteId = site.siteId
})

/**
 * updatedAt is set explicitly (oldest -> newest: Charlie, Alpha, Bravo) and
 * permalinks are prefixed aaa/bbb/ccc, so "Recently edited", "Alphabetical",
 * and "URL" sort each yield a distinct, unambiguous row order.
 */
/**
 * updatedAt is set explicitly (oldest -> newest: Charlie, Alpha, Bravo) and
 * permalinks are prefixed aaa/bbb/ccc, so "Recently edited", "Alphabetical",
 * and "URL" sort each yield a distinct, unambiguous row order.
 */
const seedSortableFolder = async (folderTitle: string) => {
  const { folder } = await seedFolder({ siteId, folderTitle })
  const baseUpdatedAt = new Date("2026-01-01T00:00:00.000Z")

  const seeds = [
    { title: "E2E Sort Charlie", permalinkPrefix: "aaa-charlie", offsetMs: 0 },
    { title: "E2E Sort Alpha", permalinkPrefix: "bbb-alpha", offsetMs: 1_000 },
    { title: "E2E Sort Bravo", permalinkPrefix: "ccc-bravo", offsetMs: 2_000 },
  ]
  for (const { title, permalinkPrefix, offsetMs } of seeds) {
    const updatedAt = new Date(baseUpdatedAt.getTime() + offsetMs)
    const { page } = await seedPageInFolder({
      siteId,
      folderId: folder.id,
      pageTitle: title,
      pagePermalink: `${permalinkPrefix}-${crypto.randomUUID().slice(0, 8)}`,
      updatedAt,
    })
    await expectResource(page.id).toMatchObject({ updatedAt })
  }

  return { folder }
}

test.describe("editor", { tag: roleTag("editor") }, () => {
  test.beforeEach(async () => {
    await ensureUserOnboarded(TEST_EMAILS.editor)
  })

  test("the folder table defaults to Recently edited sort, most-recently-updated first", async ({
    dashboard,
  }) => {
    // Arrange
    const { folder } = await seedSortableFolder(
      `E2E Sort Folder ${crypto.randomUUID().slice(0, 8)}`,
    )

    // Act
    await dashboard.gotoFolder(siteId, folder.id)

    // Assert
    await dashboard.expectResourceRowsInOrder([
      "E2E Sort Bravo",
      "E2E Sort Alpha",
      "E2E Sort Charlie",
    ])
  })

  test("switching the sort dropdown to Alphabetical reorders the folder table's rows", async ({
    dashboard,
  }) => {
    // Arrange
    const { folder } = await seedSortableFolder(
      `E2E Sort Folder ${crypto.randomUUID().slice(0, 8)}`,
    )
    await dashboard.gotoFolder(siteId, folder.id)

    // Act
    await dashboard.sortResourceTableBy("Alphabetical")

    // Assert
    await dashboard.expectResourceRowsInOrder([
      "E2E Sort Alpha",
      "E2E Sort Bravo",
      "E2E Sort Charlie",
    ])
  })

  test("switching the sort dropdown to URL reorders the folder table's rows", async ({
    dashboard,
  }) => {
    // Arrange
    const { folder } = await seedSortableFolder(
      `E2E Sort Folder ${crypto.randomUUID().slice(0, 8)}`,
    )
    await dashboard.gotoFolder(siteId, folder.id)

    // Act
    await dashboard.sortResourceTableBy("URL")

    // Assert
    await dashboard.expectResourceRowsInOrder([
      "E2E Sort Charlie",
      "E2E Sort Alpha",
      "E2E Sort Bravo",
    ])
  })

  test("pagination works across multiple pages of a folder's contents", async ({
    dashboard,
  }) => {
    // Arrange
    const { folder } = await seedFolder({
      siteId,
      folderTitle: `E2E Page Folder ${crypto.randomUUID().slice(0, 8)}`,
    })
    await seedPagesInFolder({ siteId, folderId: folder.id, count: 26 })

    await dashboard.gotoFolder(siteId, folder.id)
    await dashboard.sortResourceTableBy("Alphabetical")

    // Assert: page 1
    await dashboard.expectResourceRowVisible("E2E Sort Item 01")
    await dashboard.expectResourceRowHidden("E2E Sort Item 26")

    // Act
    await dashboard.goToResourceTablePage(2)

    // Assert: page 2
    await dashboard.expectResourceRowVisible("E2E Sort Item 26")
    await dashboard.expectResourceRowHidden("E2E Sort Item 01")
  })

  test("an empty folder renders the empty-state placeholder", async ({
    dashboard,
  }) => {
    // Arrange
    const { folder } = await seedFolder({
      siteId,
      folderTitle: `E2E Empty Folder ${crypto.randomUUID().slice(0, 8)}`,
    })

    // Act
    await dashboard.gotoFolder(siteId, folder.id)

    // Assert
    await dashboard.expectFolderEmptyState()
  })
})
