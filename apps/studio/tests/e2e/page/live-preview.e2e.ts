import crypto from "crypto"
import { roleTag, TEST_EMAILS } from "~e2e/helpers/auth"
import {
  SEEDED_PROSE_BLOCK_LABEL,
  seedFolderWithPage,
} from "~e2e/helpers/resource.factory"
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

  test("editing a block without saving updates the preview immediately", async ({
    editor,
  }) => {
    // Arrange
    const unsavedText = `Unsaved ${crypto.randomUUID().slice(0, 8)}`
    const { page: seededPage } = await seedFolderWithPage({ siteId })
    await editor.open(siteId, seededPage.id)

    // Act
    await editor.fillBlock(SEEDED_PROSE_BLOCK_LABEL, unsavedText)

    // Assert
    await editor.expectPreviewContains(unsavedText)
  })

  test("the preview still shows the saved text after save and reload", async ({
    editor,
  }) => {
    // Arrange
    const savedText = `Saved ${crypto.randomUUID().slice(0, 8)}`
    const { page: seededPage } = await seedFolderWithPage({ siteId })
    await editor.open(siteId, seededPage.id)
    await editor.editProseBlock(SEEDED_PROSE_BLOCK_LABEL, savedText)

    // Act
    await editor.reload()

    // Assert
    await editor.expectLoaded()
    await editor.expectPreviewContains(savedText)
  })

  test("reloading without saving reverts the preview to the last-saved content, not the abandoned edit", async ({
    editor,
  }) => {
    // Arrange: establish a saved baseline, then make a second, unsaved edit.
    const savedText = `Saved ${crypto.randomUUID().slice(0, 8)}`
    const abandonedText = `Abandoned ${crypto.randomUUID().slice(0, 8)}`
    const { page: seededPage } = await seedFolderWithPage({ siteId })
    await editor.open(siteId, seededPage.id)
    await editor.editProseBlock(SEEDED_PROSE_BLOCK_LABEL, savedText)
    await editor.fillBlock(savedText, abandonedText)
    await editor.expectPreviewContains(abandonedText)

    // Act
    await editor.reload()

    // Assert
    await editor.expectLoaded()
    await editor.expectPreviewContains(savedText)
  })
})
