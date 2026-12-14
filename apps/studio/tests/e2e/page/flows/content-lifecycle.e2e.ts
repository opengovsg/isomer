import crypto from "crypto"
import { roleTag, TEST_EMAILS } from "~e2e/helpers/auth"
import {
  expectResourceByTitleMatches,
  expectResourceDraftBlobContains,
  expectResourceState,
} from "~e2e/helpers/resource.expect"
import {
  SEEDED_PROSE_BLOCK_LABEL,
  seedFolderWithPage,
} from "~e2e/helpers/resource.factory"
import { provisionE2ESite } from "~e2e/helpers/site.factory"
import { ensureUserOnboarded } from "~e2e/helpers/user.factory"
import { test } from "~e2e/test"
import { ResourceState, RoleType } from "~prisma/generated/generatedEnums"

const UNIQUE_TITLE = () =>
  `E2E Lifecycle Page ${crypto.randomUUID().slice(0, 8)}`
const UNIQUE_FOLDER = () =>
  `E2E Lifecycle Folder ${crypto.randomUUID().slice(0, 8)}`

let siteId: number

test.beforeAll(async () => {
  const site = await provisionE2ESite({
    roles: [RoleType.Admin, RoleType.Publisher],
  })
  siteId = site.siteId
})

test.describe("admin", { tag: roleTag("admin") }, () => {
  test.beforeEach(async () => {
    await ensureUserOnboarded(TEST_EMAILS.admin)
  })

  test("admin can create folder and page via wizard in folder", async ({
    dashboard,
  }) => {
    // Arrange
    const folderTitle = UNIQUE_FOLDER()
    const pageTitle = UNIQUE_TITLE()

    // Act
    const { folderId } = await dashboard.createFolderViaWizard({
      siteId,
      title: folderTitle,
    })
    await dashboard.createPageViaWizard({
      startUrl: `/sites/${siteId}/folders/${folderId}`,
      title: pageTitle,
      siteId,
    })

    // Assert
    await expectResourceByTitleMatches(
      { siteId, title: pageTitle },
      {
        state: ResourceState.Draft,
        parentId: folderId,
      },
    )
  })

  test("admin can add a new block to a page and publish it", async ({
    editor,
  }) => {
    // Arrange
    const newBlockText = `Lifecycle ${crypto.randomUUID().slice(0, 8)}`
    const { page: seededPage } = await seedFolderWithPage({ siteId })

    // Act
    await editor.open(siteId, seededPage.id)
    await editor.addAndFillTextBlock(newBlockText)
    await editor.clickPublish()
    await editor.expectPublishedToast()

    // Assert
    await expectResourceState(seededPage.id, ResourceState.Published)
    await editor.expectBlockPreview(newBlockText)
  })

  test("admin can edit and publish seeded page in folder", async ({
    editor,
  }) => {
    // Arrange
    const editedText = `Lifecycle ${crypto.randomUUID().slice(0, 8)}`
    const { page: seededPage } = await seedFolderWithPage({ siteId })

    // Act
    await editor.open(siteId, seededPage.id)
    await editor.editProseBlock(SEEDED_PROSE_BLOCK_LABEL, editedText)
    await expectResourceDraftBlobContains(seededPage.id, editedText)
    await editor.clickPublish()
    await editor.expectPublishedToast()

    // Assert
    await expectResourceState(seededPage.id, ResourceState.Published)
    await editor.expectBlockPreview(editedText)
  })
})
