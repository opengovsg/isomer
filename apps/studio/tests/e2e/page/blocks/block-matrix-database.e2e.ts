import type { PageEditorPO } from "~e2e/helpers/page-editor.po"
import crypto from "crypto"
import { roleTag, TEST_EMAILS } from "~e2e/helpers/auth"
import {
  DEFAULT_CALLOUT_BLOCK_LABEL,
  seedDatabasePage,
} from "~e2e/helpers/resource.factory"
import { provisionE2ESite } from "~e2e/helpers/site.factory"
import { ensureUserOnboarded } from "~e2e/helpers/user.factory"
import { test } from "~e2e/test"
import { RoleType } from "~prisma/generated/generatedEnums"

const PROSE_TEXT = `E2E Database prose ${crypto.randomUUID().slice(0, 8)}`
const IMAGE_ALT_TEXT = `E2E Database image alt ${crypto.randomUUID().slice(0, 8)}`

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
  {
    name: "image",
    addAndSave: async (editor) => {
      await editor.addBlockByLabel("Image")
      await editor.fillFormFieldByLabel("Alternate text", IMAGE_ALT_TEXT)
      await editor.expectSaveBlockButtonEnabled()
      await editor.saveComplexBlock()
    },
    expectRendered: async (editor) => {
      await editor.expectPreviewImageVisible(IMAGE_ALT_TEXT)
    },
  },
  {
    name: "infocards",
    addAndSave: async (editor) => {
      await editor.addBlockByLabel("Cards")
      await editor.expectSaveBlockButtonEnabled()
      await editor.saveComplexBlock()
    },
    expectRendered: async (editor) => {
      await editor.expectPreviewContains("Enter a title for your first card.")
    },
  },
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

  for (const { name, addAndSave, expectRendered } of BLOCK_MATRIX_CASES) {
    test(`admin can add a ${name} block on a Database page, save, reload, and see it rendered in the preview`, async ({
      editor,
    }) => {
      // Arrange
      const { page: seededPage } = await seedDatabasePage({ siteId })
      await editor.open(siteId, seededPage.id)

      // Act
      await addAndSave(editor)
      await editor.reload()

      // Assert
      await editor.expectLoaded()
      await expectRendered(editor)
    })
  }
})
