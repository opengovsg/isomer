import { roleTag, TEST_EMAILS } from "~e2e/helpers/auth"
import {
  seedArticlePage,
  seedFolderWithPage,
} from "~e2e/helpers/resource.factory"
import { provisionE2ESite } from "~e2e/helpers/site.factory"
import { ensureUserOnboarded } from "~e2e/helpers/user.factory"
import { test } from "~e2e/test"
import { RoleType } from "~prisma/generated/generatedEnums"

const CONTENT_BLOCK_LABELS = [
  "Text",
  "Image",
  "Accordion",
  "Callout",
  "Quote",
  "Image gallery",
  "Map",
  "Video",
  "Image with text",
  "Call-to-Action",
  "Cards",
  "Columns of text",
  "Statistics",
  "FormSG",
]

let siteId: number

test.beforeAll(async () => {
  const site = await provisionE2ESite({ roles: [RoleType.Admin] })
  siteId = site.siteId
})

test.describe("admin", { tag: roleTag("admin") }, () => {
  test.beforeEach(async () => {
    await ensureUserOnboarded(TEST_EMAILS.admin)
  })

  test("Article layout's block picker hides Content-only blocks and shows Article-allowed ones", async ({
    editor,
  }) => {
    // Arrange
    const { page: seededPage } = await seedArticlePage({ siteId })
    await editor.open(siteId, seededPage.id)

    // Act
    await editor.openAddBlockPicker()

    // Assert
    await editor.expectBlockPickerOptionHidden("Statistics")
    await editor.expectBlockPickerOptionVisible("Text")
    await editor.expectBlockPickerOptionVisible("Callout")
  })

  test("Content layout's block picker shows every block allowed on Content", async ({
    editor,
  }) => {
    // Arrange
    const { page: seededPage } = await seedFolderWithPage({ siteId })
    await editor.open(siteId, seededPage.id)

    // Act
    await editor.openAddBlockPicker()

    // Assert
    for (const label of CONTENT_BLOCK_LABELS) {
      await editor.expectBlockPickerOptionVisible(label)
    }
  })
})
