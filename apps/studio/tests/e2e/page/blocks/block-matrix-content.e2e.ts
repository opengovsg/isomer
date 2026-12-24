import type { PageEditorPO } from "~e2e/helpers/page-editor.po"
import crypto from "crypto"
import { roleTag, TEST_EMAILS } from "~e2e/helpers/auth"
import {
  DEFAULT_CALLOUT_BLOCK_LABEL,
  seedFolderWithPage,
} from "~e2e/helpers/resource.factory"
import { provisionE2ESite } from "~e2e/helpers/site.factory"
import { ensureUserOnboarded } from "~e2e/helpers/user.factory"
import { test } from "~e2e/test"
import { RoleType } from "~prisma/generated/generatedEnums"

interface BlockMatrixCase {
  name: string
  pickerLabel: string
  fillBeforeSave?: (editor: PageEditorPO, detailText: string) => Promise<void>
  assertRendered: (editor: PageEditorPO, detailText: string) => Promise<void>
}

const CONTENT_BLOCK_MATRIX_CASES: BlockMatrixCase[] = [
  {
    name: "image",
    pickerLabel: "Image",
    assertRendered: async (editor) => {
      await editor.expectPreviewImageVisible("Enter a descriptive alt text.")
    },
  },
  {
    name: "accordion",
    pickerLabel: "Accordion",
    fillBeforeSave: async (editor, detailText) => {
      await editor.fillNestedProseContent(detailText)
    },
    assertRendered: async (editor) => {
      await editor.expectPreviewContains("Title for the accordion item")
    },
  },
  {
    name: "callout",
    pickerLabel: "Callout",
    assertRendered: async (editor) => {
      await editor.expectPreviewContains(DEFAULT_CALLOUT_BLOCK_LABEL)
    },
  },
  {
    name: "blockquote",
    pickerLabel: "Quote",
    assertRendered: async (editor) => {
      await editor.expectPreviewContains("Enter your quote here.")
    },
  },
  {
    name: "contentpic",
    pickerLabel: "Image with text",
    assertRendered: async (editor) => {
      await editor.expectPreviewContains(
        "Enter content to place beside the image.",
      )
      await editor.expectPreviewImageVisible(
        "Describe what the image is about.",
      )
    },
  },
  {
    name: "infobar",
    pickerLabel: "Call-to-Action",
    assertRendered: async (editor) => {
      await editor.expectPreviewContains(
        "Enter a strong message or call-to-action.",
      )
    },
  },
  {
    name: "imagegallery",
    pickerLabel: "Image gallery",
    assertRendered: async (editor) => {
      await editor.expectPreviewRegionVisible("Image gallery")
    },
  },
  {
    name: "infocards",
    pickerLabel: "Cards",
    assertRendered: async (editor) => {
      await editor.expectPreviewContains("Enter a title.")
      await editor.expectPreviewContains("Enter a title for your first card.")
    },
  },
  {
    name: "infocols",
    pickerLabel: "Columns of text",
    assertRendered: async (editor) => {
      await editor.expectPreviewContains("Enter a title.")
      await editor.expectPreviewContains("Enter a title for your first column.")
    },
  },
  {
    name: "keystatistics",
    pickerLabel: "Statistics",
    assertRendered: async (editor) => {
      await editor.expectPreviewContains("Enter a title.")
      await editor.expectPreviewContains("Enter a label for each item.")
    },
  },
  {
    name: "map",
    pickerLabel: "Map",
    assertRendered: async (editor) => {
      await editor.expectPreviewIframeTitle("Map of the Singapore region")
    },
  },
  {
    name: "video",
    pickerLabel: "Video",
    assertRendered: async (editor) => {
      await editor.expectPreviewVideoPlayButtonVisible(
        "Play video: Kit Chan sings 'Home' at NDP 2025",
      )
    },
  },
  {
    name: "formsg",
    pickerLabel: "FormSG",
    assertRendered: async (editor) => {
      await editor.expectPreviewIframeTitle(
        "Fill in a sample feedback form for Isomer.",
      )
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

  test("prose block renders its own text in the preview after save and reload", async ({
    editor,
  }) => {
    // Arrange
    const text = `E2E Block Matrix Prose ${crypto.randomUUID().slice(0, 8)}`
    const { page: seededPage } = await seedFolderWithPage({ siteId })
    await editor.open(siteId, seededPage.id)

    // Act
    await editor.addAndFillTextBlock(text)
    await editor.reload()
    await editor.expectLoaded()

    // Assert
    await editor.expectPreviewContains(text)
  })

  for (const testCase of CONTENT_BLOCK_MATRIX_CASES) {
    test(`${testCase.name} block renders its default content in the preview after save and reload`, async ({
      editor,
    }) => {
      // Arrange
      const detailText = `E2E Block Matrix ${testCase.name} detail ${crypto.randomUUID().slice(0, 8)}`
      const { page: seededPage } = await seedFolderWithPage({ siteId })
      await editor.open(siteId, seededPage.id)

      // Act
      await editor.addBlockByLabel(testCase.pickerLabel)
      await testCase.fillBeforeSave?.(editor, detailText)
      await editor.expectSaveBlockButtonEnabled()
      await editor.saveComplexBlock()
      await editor.reload()
      await editor.expectLoaded()

      // Assert
      await testCase.assertRendered(editor, detailText)
    })
  }
})
