import crypto from "crypto"
import { TEST_EMAILS, roleTag } from "~e2e/helpers/auth"
import { expectDraftIndexPage } from "~e2e/helpers/collection.expect"
import { seedCollection } from "~e2e/helpers/resource.factory"
import { provisionE2ESite } from "~e2e/helpers/site.factory"
import { ensureUserOnboarded } from "~e2e/helpers/user.factory"
import { test } from "~e2e/test"
import { RoleType } from "~prisma/generated/generatedEnums"

let siteId: number
let indexPageId: string

test.beforeAll(async () => {
  const site = await provisionE2ESite({ roles: [RoleType.Admin] })
  siteId = site.siteId
  const { indexPage } = await seedCollection({ siteId })
  indexPageId = indexPage.id
})

test.describe("admin", { tag: roleTag("admin") }, () => {
  test.beforeEach(async () => {
    await ensureUserOnboarded(TEST_EMAILS.admin)
  })

  test("collection display options persist after save and reload", async ({
    collection,
  }) => {
    const summary = `E2E display summary ${crypto.randomUUID().slice(0, 8)}`
    await collection.gotoIndex(siteId, indexPageId)

    // Arrange
    await collection.expectManageCollectionVisible()
    await collection.openCollectionDisplay()

    // Act
    await collection.fillCollectionSummary(summary)
    await collection.chooseLayout("2-column")
    await collection.chooseSortOrder("By title, A → Z")
    await collection.setShowDate(false)
    await collection.enableThumbnails("Use first image")
    await collection.saveCollectionDisplay()
    await collection.reload()
    await collection.expectManageCollectionVisible()
    await collection.openCollectionDisplay()

    // Assert
    await collection.expectCollectionSummary(summary)
    await collection.expectLayoutSelected("2-column")
    await expectDraftIndexPage(indexPageId).toMatchObject({
      subtitle: summary,
      variant: "blog",
      sortOrder: "title-asc",
      showDate: false,
      showThumbnail: { fallback: "first-image" },
    })
  })
})
