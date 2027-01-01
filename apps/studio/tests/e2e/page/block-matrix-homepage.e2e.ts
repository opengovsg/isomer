import type { PageEditorPO } from "~e2e/helpers/page-editor.po"
import { expect } from "@playwright/test"
import crypto from "crypto"
import { roleTag, TEST_EMAILS } from "~e2e/helpers/auth"
import {
  seedCollectionWithPage,
  seedHomepageHero,
} from "~e2e/helpers/resource.factory"
import { provisionE2ESite } from "~e2e/helpers/site.factory"
import { getE2EUserId } from "~e2e/helpers/user.db"
import { ensureUserOnboarded } from "~e2e/helpers/user.factory"
import { test } from "~e2e/test"
import { ResourceState, RoleType } from "~prisma/generated/generatedEnums"

const openHomepageEditor = async (editor: PageEditorPO) => {
  const site = await provisionE2ESite({ roles: [RoleType.Admin] })
  const { rootPageId } = await seedHomepageHero({ siteId: site.siteId })
  await editor.open(site.siteId, rootPageId)
  return { siteId: site.siteId }
}

const SIMPLE_HOMEPAGE_BLOCKS: {
  pickerLabel: string
  previewText: string
  assertPreview?: (editor: PageEditorPO) => Promise<void>
}[] = [
  { pickerLabel: "Cards", previewText: "Enter a title for your first card." },
  { pickerLabel: "Statistics", previewText: "Show growth numbers" },
  {
    pickerLabel: "Columns of text",
    previewText: "Enter a title for your first column.",
  },
  { pickerLabel: "Image with text", previewText: "Elaborate on the title." },
  {
    pickerLabel: "Call-to-Action",
    previewText: "Enter a strong message or call-to-action.",
  },
  { pickerLabel: "Quote", previewText: "Enter your quote here." },
  {
    pickerLabel: "Logo cloud",
    previewText: "Our partners",
    assertPreview: async (editor) => {
      await editor.expectPreviewRegionVisible("Our partners")
    },
  },
]

test.describe("admin", { tag: roleTag("admin") }, () => {
  test.beforeEach(async () => {
    await ensureUserOnboarded(TEST_EMAILS.admin)
  })

  for (const {
    pickerLabel,
    previewText,
    assertPreview,
  } of SIMPLE_HOMEPAGE_BLOCKS) {
    test(`${pickerLabel} block renders in the preview after save and reload`, async ({
      editor,
    }) => {
      // Arrange
      await openHomepageEditor(editor)

      // Act
      await editor.addBlockByLabel(pickerLabel)
      await editor.expectSaveBlockButtonEnabled()
      await editor.saveComplexBlock()
      await editor.reload()
      await editor.expectLoaded()

      // Assert
      if (assertPreview) {
        await assertPreview(editor)
      } else {
        await editor.expectPreviewContains(previewText)
      }
    })
  }

  test("collectionblock renders the selected collection's page after save and reload", async ({
    editor,
  }) => {
    // Arrange
    const suffix = crypto.randomUUID().slice(0, 8)
    const collectionTitle = `E2E Homepage Collection ${suffix}`
    const collectionPageTitle = `E2E Homepage Collection Page ${suffix}`
    const { siteId } = await openHomepageEditor(editor)
    const adminUserId = await getE2EUserId(TEST_EMAILS.admin)
    await seedCollectionWithPage({
      siteId,
      collectionTitle,
      pageTitle: collectionPageTitle,
      state: ResourceState.Published,
      userId: adminUserId,
    })

    // Act
    await editor.addBlockByLabel("Link a Collection")
    await editor.selectCollection(collectionTitle)
    await editor.expectSaveBlockButtonEnabled()
    await editor.saveComplexBlock()
    await editor.reload()
    await editor.expectLoaded()

    // Assert
    await expect(
      editor.previewFrame().getByRole("heading", { name: collectionTitle }),
    ).toBeVisible()
    await editor.expectPreviewContains("Article title")
  })

  test("antiscambanner can be added and saved, and renders in preview", async ({
    editor,
  }) => {
    // Arrange
    await openHomepageEditor(editor)

    // Act
    await editor.addBlockByLabel("Anti-scam disclaimer")
    await editor.expectSaveBlockButtonEnabled()
    await editor.saveComplexBlock()
    await editor.reload()
    await editor.expectLoaded()

    // Assert
    await editor.expectPreviewContains(
      "Government officials will never ask you to transfer money over a phone call.",
    )
  })
})
