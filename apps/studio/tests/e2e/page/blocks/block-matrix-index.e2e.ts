import type { PageEditorPO } from "~e2e/helpers/page-editor.po"
import crypto from "crypto"
import { roleTag, TEST_EMAILS } from "~e2e/helpers/auth"
import {
  DEFAULT_CALLOUT_BLOCK_LABEL,
  seedFolderIndexPage,
  seedPageInFolder,
} from "~e2e/helpers/resource.factory"
import { provisionE2ESite } from "~e2e/helpers/site.factory"
import { getE2EUserId } from "~e2e/helpers/user.db"
import { ensureUserOnboarded } from "~e2e/helpers/user.factory"
import { test } from "~e2e/test"
import { ResourceState, RoleType } from "~prisma/generated/generatedEnums"

const PROSE_TEXT = `E2E Index prose ${crypto.randomUUID().slice(0, 8)}`

interface BlockMatrixCase {
  name: string
  addAndSave: (editor: PageEditorPO) => Promise<void>
  expectRendered: (editor: PageEditorPO) => Promise<void>
}

const BLOCK_MATRIX_CASES: BlockMatrixCase[] = [
  {
    name: "prose",
    addAndSave: async (editor) => {
      await editor.addAndFillTextBlock(PROSE_TEXT)
    },
    expectRendered: async (editor) => {
      await editor.expectPreviewContains(PROSE_TEXT)
    },
  },
  {
    name: "callout",
    addAndSave: async (editor) => {
      await editor.addBlockByLabel("Callout")
      await editor.expectSaveBlockButtonEnabled()
      await editor.saveComplexBlock()
    },
    expectRendered: async (editor) => {
      await editor.expectPreviewContains(DEFAULT_CALLOUT_BLOCK_LABEL)
    },
  },
]

let siteId: number
let adminUserId: string

test.beforeAll(async () => {
  const site = await provisionE2ESite({ roles: [RoleType.Admin] })
  siteId = site.siteId
  adminUserId = await getE2EUserId(TEST_EMAILS.admin)
})

test.describe("admin", { tag: roleTag("admin") }, () => {
  test.beforeEach(async () => {
    await ensureUserOnboarded(TEST_EMAILS.admin)
  })

  test("admin can add a Child pages block that renders links to the folder's published child pages", async ({
    editor,
  }) => {
    // Arrange
    const suffix = crypto.randomUUID().slice(0, 8)
    const { folder, indexPage } = await seedFolderIndexPage({
      siteId,
      folderTitle: `E2E Index Childrenpages ${suffix}`,
      content: [],
    })
    const childPageTitle = `E2E Index Child Page ${suffix}`
    await seedPageInFolder({
      siteId,
      folderId: folder.id,
      pageTitle: childPageTitle,
      state: ResourceState.Published,
      userId: adminUserId,
    })
    await editor.open(siteId, indexPage.id)

    // Act
    await editor.addBlockByLabel("Child pages")
    await editor.expectSaveBlockButtonEnabled()
    await editor.saveComplexBlock()
    await editor.reload()

    // Assert
    await editor.expectLoaded()
    await editor.expectPreviewChildPageLink(childPageTitle)
  })

  for (const { name, addAndSave, expectRendered } of BLOCK_MATRIX_CASES) {
    test(`admin can add a ${name} block on an Index page, save, reload, and see it rendered in the preview`, async ({
      editor,
    }) => {
      // Arrange
      const { indexPage } = await seedFolderIndexPage({ siteId })
      await editor.open(siteId, indexPage.id)

      // Act
      await addAndSave(editor)
      await editor.reload()

      // Assert
      await editor.expectLoaded()
      await expectRendered(editor)
    })
  }
})
