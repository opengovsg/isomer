import { roleTag, TEST_EMAILS } from "~e2e/helpers/auth"
import { seedFolderWithPage } from "~e2e/helpers/resource.factory"
import { provisionE2ESite } from "~e2e/helpers/site.factory"
import { ensureUserOnboarded } from "~e2e/helpers/user.factory"
import { test } from "~e2e/test"
import { RoleType } from "~prisma/generated/generatedEnums"

let siteId: number

test.beforeAll(async () => {
  const site = await provisionE2ESite({ roles: [RoleType.Admin] })
  siteId = site.siteId
})

test.describe("admin", { tag: roleTag("admin") }, () => {
  test.beforeEach(async () => {
    await ensureUserOnboarded(TEST_EMAILS.admin)
  })

  test("clearing an image block's alt text disables Save and shows an inline error", async ({
    editor,
  }) => {
    // Arrange
    const { page: seededPage } = await seedFolderWithPage({ siteId })
    await editor.open(siteId, seededPage.id)
    await editor.addBlockByLabel("Image")
    await editor.expectSaveBlockButtonEnabled()

    // Act
    await editor.fillFormFieldByLabel("Alternate text", "")

    // Assert
    await editor.expectSaveBlockButtonDisabled()
    await editor.expectFieldErrorText(
      /Alternate text.*(must be descriptive|cannot be empty)/i,
    )
  })

  test("refilling the alt text re-enables Save and clears the error", async ({
    editor,
  }) => {
    // Arrange
    const { page: seededPage } = await seedFolderWithPage({ siteId })
    await editor.open(siteId, seededPage.id)
    await editor.addBlockByLabel("Image")
    await editor.fillFormFieldByLabel("Alternate text", "")
    await editor.expectSaveBlockButtonDisabled()

    // Act
    await editor.fillFormFieldByLabel(
      "Alternate text",
      "A descriptive caption of the uploaded image",
    )

    // Assert
    await editor.expectSaveBlockButtonEnabled()
  })
})
