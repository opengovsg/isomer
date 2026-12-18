import type { PageEditorPO } from "~e2e/helpers/page-editor.po"
import crypto from "crypto"
import { roleTag, TEST_EMAILS } from "~e2e/helpers/auth"
import {
  DEFAULT_CALLOUT_BLOCK_LABEL,
  seedArticlePage,
} from "~e2e/helpers/resource.factory"
import { provisionE2ESite } from "~e2e/helpers/site.factory"
import { ensureUserOnboarded } from "~e2e/helpers/user.factory"
import { test } from "~e2e/test"
import { RoleType } from "~prisma/generated/generatedEnums"

interface DefaultBlockCase {
  label: string
  addAndSave: (editor: PageEditorPO) => Promise<void>
  expectRendered: (editor: PageEditorPO) => Promise<void>
}

const DEFAULT_BLOCK_CASES: DefaultBlockCase[] = [
  {
    label: "Image",
    addAndSave: async (editor) => {
      await editor.expectSaveBlockButtonEnabled()
      await editor.saveComplexBlock()
    },
    expectRendered: (editor) =>
      editor.expectPreviewImageVisible("Enter a descriptive alt text."),
  },
  {
    label: "Accordion",
    addAndSave: async (editor) => {
      await editor.fillNestedProseContent(
        "Accordion details for the e2e block matrix",
      )
      await editor.expectSaveBlockButtonEnabled()
      await editor.saveComplexBlock()
    },
    expectRendered: (editor) =>
      editor.expectPreviewContains("Title for the accordion item"),
  },
  {
    label: "Callout",
    addAndSave: async (editor) => {
      await editor.expectSaveBlockButtonEnabled()
      await editor.saveComplexBlock()
    },
    expectRendered: (editor) =>
      editor.expectPreviewContains(DEFAULT_CALLOUT_BLOCK_LABEL),
  },
  {
    label: "Quote",
    addAndSave: async (editor) => {
      await editor.expectSaveBlockButtonEnabled()
      await editor.saveComplexBlock()
    },
    expectRendered: (editor) =>
      editor.expectPreviewContains("Enter your quote here."),
  },
  {
    label: "Image gallery",
    addAndSave: async (editor) => {
      await editor.expectSaveBlockButtonEnabled()
      await editor.saveComplexBlock()
    },
    expectRendered: (editor) =>
      editor.expectPreviewRegionVisible("Image gallery"),
  },
  {
    label: "Map",
    addAndSave: async (editor) => {
      await editor.expectSaveBlockButtonEnabled()
      await editor.saveComplexBlock()
    },
    expectRendered: (editor) =>
      editor.expectPreviewIframeTitle("Map of the Singapore region"),
  },
  {
    label: "Video",
    addAndSave: async (editor) => {
      await editor.expectSaveBlockButtonEnabled()
      await editor.saveComplexBlock()
    },
    expectRendered: (editor) =>
      editor.expectPreviewVideoPlayButtonVisible(
        "Play video: Kit Chan sings 'Home' at NDP 2025",
      ),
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

  test("adding a Text block, saving, and reloading renders it in the Article preview", async ({
    editor,
  }) => {
    // Arrange
    const text = `E2E article prose ${crypto.randomUUID().slice(0, 8)}`
    const { page: seededPage } = await seedArticlePage({ siteId })
    await editor.open(siteId, seededPage.id)

    // Act
    await editor.addAndFillTextBlock(text)
    await editor.reload()

    // Assert
    await editor.expectLoaded()
    await editor.expectPreviewContains(text)
  })

  for (const { label, addAndSave, expectRendered } of DEFAULT_BLOCK_CASES) {
    test(`adding a ${label} block with its default content, saving, and reloading renders it in the Article preview`, async ({
      editor,
    }) => {
      // Arrange
      const { page: seededPage } = await seedArticlePage({ siteId })
      await editor.open(siteId, seededPage.id)

      // Act
      await editor.addBlockByLabel(label)
      await addAndSave(editor)
      await editor.reload()

      // Assert
      await editor.expectLoaded()
      await expectRendered(editor)
    })
  }
})
