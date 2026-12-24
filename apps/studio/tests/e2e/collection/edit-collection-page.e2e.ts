import crypto from "crypto"
import { roleTag, TEST_EMAILS } from "~e2e/helpers/auth"
import { expectResourceDraftBlobContains } from "~e2e/helpers/resource.expect"
import { seedCollectionWithPage } from "~e2e/helpers/resource.factory"
import { provisionE2ESite } from "~e2e/helpers/site.factory"
import { ensureUserOnboarded } from "~e2e/helpers/user.factory"
import { test } from "~e2e/test"
import { RoleType } from "~prisma/generated/generatedEnums"

let siteId: number

test.beforeAll(async () => {
  const site = await provisionE2ESite({ roles: [RoleType.Editor] })
  siteId = site.siteId
})

test.describe("editor", { tag: roleTag("editor") }, () => {
  test.beforeEach(async () => {
    await ensureUserOnboarded(TEST_EMAILS.editor)
  })

  test("editor can edit a collection page article summary and persist after reload", async ({
    editor,
  }) => {
    const editedSummary = `Edited summary ${crypto.randomUUID().slice(0, 8)}`

    // Arrange
    const { collectionPage } = await seedCollectionWithPage({ siteId })
    await editor.open(siteId, collectionPage.id)

    // Act
    await editor.editArticleHeaderSummary(editedSummary)

    // Assert
    await expectResourceDraftBlobContains(collectionPage.id, editedSummary)
    await editor.reload()
    await editor.expectLoaded()
    await editor.expectArticleHeaderSummary(editedSummary)
  })
})
