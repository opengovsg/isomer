import crypto from "crypto"
import { TEST_EMAILS, roleTag } from "~e2e/helpers/auth"
import {
  createCollectionPage,
  createCollectionWithTagCategories,
  deleteCollection,
} from "~e2e/helpers/collection.factory"
import { expectResourceDraftTagged } from "~e2e/helpers/resource.expect"
import { provisionE2ESite } from "~e2e/helpers/site.factory"
import { ensureUserOnboarded } from "~e2e/helpers/user.factory"
import { test } from "~e2e/test"
import { RoleType } from "~prisma/generated/generatedEnums"

const TAG_OPTION_ID = crypto.randomUUID()

let siteId: number

test.beforeAll(async () => {
  const site = await provisionE2ESite({
    roles: [RoleType.Admin, RoleType.Editor],
  })
  siteId = site.siteId
})

test.describe("editor", { tag: roleTag("editor") }, () => {
  let collectionId: string

  test.beforeEach(async () => {
    await ensureUserOnboarded(TEST_EMAILS.editor)
    const collection = await createCollectionWithTagCategories(
      [
        {
          id: crypto.randomUUID(),
          label: "Topic",
          isRequired: false,
          options: [{ id: TAG_OPTION_ID, label: "Technology" }],
        },
      ],
      siteId,
    )
    collectionId = collection.collectionId
  })

  test.afterEach(async () => {
    await deleteCollection(collectionId)
  })

  test("editor can assign tags on a collection page", async ({
    collection,
    editor,
  }) => {
    const collectionPage = await createCollectionPage({
      collectionId,
      siteId,
    })

    // Arrange
    await editor.gotoPage(siteId, collectionPage.id)
    await collection.openArticleHeader()

    // Act
    await collection.selectTagOption("Topic", "Technology")
    await collection.saveArticleHeaderChanges()

    // Assert
    await expectResourceDraftTagged(collectionPage.id).toContain(TAG_OPTION_ID)
  })
})
