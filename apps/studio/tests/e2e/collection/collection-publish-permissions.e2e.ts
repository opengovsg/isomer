import { TEST_EMAILS, roleTag } from "~e2e/helpers/auth"
import {
  seedCollection,
  seedCollectionLink,
  seedCollectionWithPage,
} from "~e2e/helpers/resource.factory"
import { provisionE2ESite } from "~e2e/helpers/site.factory"
import { ensureUserOnboarded } from "~e2e/helpers/user.factory"
import { test } from "~e2e/test"
import { RoleType } from "~prisma/generated/generatedEnums"

let siteId: number
let collectionId: string
let indexPageId: string

test.beforeAll(async () => {
  const site = await provisionE2ESite({
    roles: [RoleType.Admin, RoleType.Editor, RoleType.Publisher],
  })
  siteId = site.siteId
  const seeded = await seedCollection({ siteId })
  collectionId = seeded.collection.id
  indexPageId = seeded.indexPage.id
})

test.describe("editor", { tag: roleTag("editor") }, () => {
  test.beforeEach(async () => {
    await ensureUserOnboarded(TEST_EMAILS.editor)
  })

  test("editor sees a disabled Publish button on a collection page", async ({
    editor,
  }) => {
    // Arrange
    const { collectionPage } = await seedCollectionWithPage({ siteId })

    // Act
    await editor.gotoPage(siteId, collectionPage.id)

    // Assert
    await editor.expectPublishButtonDisabled()
  })

  test("editor sees a disabled Publish button on a collection link", async ({
    linkEditor,
    editor,
  }) => {
    // Arrange
    const { collectionLink } = await seedCollectionLink({
      siteId,
      collectionId,
    })

    // Act
    await linkEditor.gotoLink(siteId, collectionLink.id)

    // Assert
    await editor.expectPublishButtonDisabled()
  })

  test("editor sees a disabled Publish button on the collection index", async ({
    collection,
    editor,
  }) => {
    // Arrange / Act
    await collection.gotoIndex(siteId, indexPageId)

    // Assert
    await editor.expectPublishButtonDisabled()
  })
})
