import crypto from "crypto"
import { roleTag, TEST_EMAILS } from "~e2e/helpers/auth"
import { expectResourceDraftBlobContains } from "~e2e/helpers/resource.expect"
import {
  seedCollection,
  seedCollectionLink,
  seedRootPage,
} from "~e2e/helpers/resource.factory"
import { provisionE2ESite } from "~e2e/helpers/site.factory"
import { ensureUserOnboarded } from "~e2e/helpers/user.factory"
import { test } from "~e2e/test"
import { RoleType } from "~prisma/generated/generatedEnums"

let siteId: number
let collectionId: string

test.beforeAll(async () => {
  const site = await provisionE2ESite({ roles: [RoleType.Editor] })
  siteId = site.siteId
  const { collection } = await seedCollection({ siteId })
  collectionId = collection.id
})

test.describe("editor", { tag: roleTag("editor") }, () => {
  test.beforeEach(async () => {
    await ensureUserOnboarded(TEST_EMAILS.editor)
  })

  test("internal link to another page persists after save and reload", async ({
    linkEditor,
  }) => {
    const suffix = crypto.randomUUID().slice(0, 8)
    const linkTitle = `E2E Internal Link Source ${suffix}`
    const targetPageTitle = `E2E Internal Link Target ${suffix}`

    // Arrange
    const { collectionLink } = await seedCollectionLink({
      siteId,
      collectionId,
      linkTitle,
    })
    const { page: targetPage } = await seedRootPage({
      siteId,
      pageTitle: targetPageTitle,
    })
    await linkEditor.gotoLink(siteId, collectionLink.id)
    await linkEditor.expectLoaded()

    // Act
    await linkEditor.addInternalLink(targetPageTitle)
    await linkEditor.save()

    // Assert
    await expectResourceDraftBlobContains(
      collectionLink.id,
      `[resource:${siteId}:${targetPage.id}]`,
    )
    await linkEditor.reload()
    await linkEditor.expectLoaded()
    await linkEditor.expectInternalLinkTarget(targetPage.permalink)
  })
})
