import { expect } from "@playwright/test"
import { fileURLToPath } from "url"
import { roleTag, TEST_EMAILS } from "~e2e/helpers/auth"
import {
  mockAssetUploadRoutes,
  mockPresignedPutUrl,
} from "~e2e/helpers/network"
import { seedFolderWithPage } from "~e2e/helpers/resource.factory"
import { provisionE2ESite } from "~e2e/helpers/site.factory"
import { ensureUserOnboarded } from "~e2e/helpers/user.factory"
import { test } from "~e2e/test"
import { RoleType } from "~prisma/generated/generatedEnums"

const LOGO_FIXTURE = fileURLToPath(
  new URL("../../helpers/e2e-logo.png", import.meta.url),
)
const LOGO_FILENAME = "e2e-logo.png"

const SECOND_IMAGE = {
  name: "second-image.png",
  mimeType: "image/png",
  buffer: Buffer.from("fake-image-2"),
}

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

  test.describe("image block", () => {
    test("admin can upload an image, set alt text and caption, and persist after reload", async ({
      editor,
    }) => {
      // Arrange
      const { page: seededPage } = await seedFolderWithPage({ siteId })
      await editor.open(siteId, seededPage.id)
      const alt = "A view of the site's landing page from above"
      const caption = "Taken during the site launch review."

      // Act
      await editor.addBlockByLabel("Image")
      await editor.uploadImageAndSkipAdjustment(LOGO_FIXTURE)
      await expect(editor.imageFilenameText(LOGO_FILENAME)).toBeVisible()
      await editor.fillFormFieldByLabel("Alternate text", alt)
      await editor.fillFormFieldByLabel("Caption", caption)
      await editor.saveComplexBlock()
      await editor.reload()
      await editor.expectLoaded()
      await editor.openBlockEditor(LOGO_FILENAME)

      // Assert
      await expect(editor.imageFilenameText(LOGO_FILENAME)).toBeVisible()
      await editor.expectFormFieldValue("Alternate text", alt)
      await editor.expectFormFieldValue("Caption", caption)
    })

    test("admin can replace an uploaded image with a different one", async ({
      editor,
    }) => {
      // Arrange
      const { page: seededPage } = await seedFolderWithPage({ siteId })
      await editor.open(siteId, seededPage.id)
      const alt = "A view of the community garden in autumn"
      const caption = "Updated after the autumn planting."
      await editor.addBlockByLabel("Image")
      await editor.uploadImageAndSkipAdjustment(LOGO_FIXTURE)
      await expect(editor.imageFilenameText(LOGO_FILENAME)).toBeVisible()

      // Act
      await editor.removeUploadedImageButton().click()
      await editor.uploadImageAndSkipAdjustment(SECOND_IMAGE)
      await expect(editor.imageFilenameText(SECOND_IMAGE.name)).toBeVisible()
      await editor.fillFormFieldByLabel("Alternate text", alt)
      await editor.fillFormFieldByLabel("Caption", caption)
      await editor.saveComplexBlock()
      await editor.reload()
      await editor.expectLoaded()
      await editor.openBlockEditor(SECOND_IMAGE.name)

      // Assert
      await expect(editor.imageFilenameText(SECOND_IMAGE.name)).toBeVisible()
      await editor.expectFormFieldValue("Alternate text", alt)
      await editor.expectFormFieldValue("Caption", caption)
    })

    test("removing the uploaded image resets the field to an empty dropzone and disables Save", async ({
      editor,
    }) => {
      // Arrange
      const { page: seededPage } = await seedFolderWithPage({ siteId })
      await editor.open(siteId, seededPage.id)
      await editor.addBlockByLabel("Image")
      await editor.uploadImageAndSkipAdjustment(LOGO_FIXTURE)
      await expect(editor.imageFilenameText(LOGO_FILENAME)).toBeVisible()
      await editor.fillFormFieldByLabel(
        "Alternate text",
        "A view of the site's landing page from above",
      )
      await editor.saveComplexBlock()
      await editor.reload()
      await editor.expectLoaded()
      await editor.openBlockEditor(LOGO_FILENAME)
      await expect(editor.imageFilenameText(LOGO_FILENAME)).toBeVisible()

      // Act
      await editor.removeUploadedImageButton().click()

      // Assert
      await expect(editor.removeUploadedImageButton()).toBeHidden()
      await editor.expectSaveBlockButtonDisabled()
    })
  })

  test.describe("image gallery block", () => {
    test("admin can add multiple images with alt text and captions, persisted after reload", async ({
      editor,
    }) => {
      // Arrange
      const { page: seededPage } = await seedFolderWithPage({ siteId })
      await editor.open(siteId, seededPage.id)
      const galleryImage2 = {
        name: "gallery-image-2.png",
        mimeType: "image/png",
        buffer: Buffer.from("fake-gallery-image-2"),
      }
      const alt1 = "A view of the renovated library entrance"
      const caption1 = "Taken after the renovation completed."
      const alt2 = "A view of the community garden in spring"
      const caption2 = "Taken during the spring open house."

      // Act
      await editor.addBlockByLabel("Image gallery")
      await editor.openGalleryItem(1, /placeholder_no_image|Item 1/)
      await editor.uploadImageAndSkipAdjustment(LOGO_FIXTURE)
      await expect(editor.imageFilenameText(LOGO_FILENAME)).toBeVisible()
      await editor.fillFormFieldByLabel("Alternate text", alt1)
      await editor.fillFormFieldByLabel("Caption", caption1)
      await editor.returnFromNestedItem("Images")

      await editor.openGalleryItem(2, /placeholder_no_image|Item 2/)
      await editor.uploadImageAndSkipAdjustment(galleryImage2)
      await expect(editor.imageFilenameText(galleryImage2.name)).toBeVisible()
      await editor.fillFormFieldByLabel("Alternate text", alt2)
      await editor.fillFormFieldByLabel("Caption", caption2)
      await editor.returnFromNestedItem("Images")

      await editor.saveComplexBlock()
      await editor.reload()
      await editor.expectLoaded()
      await editor.openBlockEditor("Image Gallery")

      // Assert
      await editor.openGalleryItem(1, /e2e-logo\.png|Item 1/)
      await editor.expectFormFieldValue("Alternate text", alt1)
      await editor.expectFormFieldValue("Caption", caption1)
      await editor.returnFromNestedItem("Images")

      await editor.openGalleryItem(2, /gallery-image-2\.png|Item 2/)
      await editor.expectFormFieldValue("Alternate text", alt2)
      await editor.expectFormFieldValue("Caption", caption2)
    })
  })
})
