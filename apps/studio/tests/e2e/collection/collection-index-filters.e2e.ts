import crypto from "crypto"
import { MAX_TAG_OPTION_IDS_FOR_USAGE_COUNT } from "~/schemas/collection-limits"
import { TEST_EMAILS, roleTag } from "~e2e/helpers/auth"
import { expectDraftIndexPage } from "~e2e/helpers/collection.expect"
import {
  createCollectionPage,
  createCollectionWithTagCategories,
} from "~e2e/helpers/collection.factory"
import { failTagOptionsUsageCount } from "~e2e/helpers/network"
import { seedCollection } from "~e2e/helpers/resource.factory"
import { provisionE2ESite } from "~e2e/helpers/site.factory"
import { ensureUserOnboarded } from "~e2e/helpers/user.factory"
import { test } from "~e2e/test"
import { RoleType } from "~prisma/generated/generatedEnums"

const option = (label: string) => ({
  id: crypto.randomUUID(),
  label,
})

let siteId: number

test.beforeAll(async () => {
  const site = await provisionE2ESite({ roles: [RoleType.Admin] })
  siteId = site.siteId
})

test.describe("admin", { tag: roleTag("admin") }, () => {
  test.beforeEach(async () => {
    await ensureUserOnboarded(TEST_EMAILS.admin)
  })

  test("admin can add a required filter with options, save, and reload", async ({
    collection,
  }) => {
    // Arrange
    const { indexPage } = await seedCollection({ siteId })
    await collection.gotoIndex(siteId, indexPage.id)
    await collection.expectManageCollectionVisible()
    await collection.openFilters()
    await collection.expectManageFiltersDrawerOpen()

    // Act
    await collection.addFilter()
    await collection.fillFilterName("Topic")
    await collection.setFilterRequired(true)
    await collection.chooseFilterPresentation("Plaintext")
    await collection.addOption()
    await collection.renameOptionAtIndex(0, "Technology")
    await collection.addOption()
    await collection.renameOptionAtIndex(1, "Policy")
    await collection.saveFilters()
    await collection.reload()
    await collection.expectManageCollectionVisible()
    await collection.openFilters()
    await collection.openFilterNamed("Topic")

    // Assert
    await collection.expectRequiredChecked(true)
    await collection.expectFilterPresentationSelected("Plaintext")
    await collection.expectOptionNamedVisible("Technology")
    await collection.expectOptionNamedVisible("Policy")
    await expectDraftIndexPage(indexPage.id).toMatchObject({
      tagCategories: [
        {
          label: "Topic",
          isRequired: true,
          display: "plaintext",
          options: [{ label: "Technology" }, { label: "Policy" }],
        },
      ],
    })
  })

  test("admin can edit filter and option names", async ({ collection }) => {
    const seeded = await createCollectionWithTagCategories(
      [
        {
          id: crypto.randomUUID(),
          label: "Old filter",
          isRequired: false,
          options: [option("Old option")],
        },
      ],
      siteId,
    )
    await collection.gotoIndex(siteId, seeded.indexPageId)

    // Arrange
    await collection.openFilters()
    await collection.openFilterNamed("Old filter")

    // Act
    await collection.fillFilterName("Renamed filter")
    await collection.renameOptionAtIndex(0, "Renamed option")
    await collection.returnToFilters()

    // Assert
    await collection.expectFilterNamedVisible("Renamed filter")
    await collection.openFilterNamed("Renamed filter")
    await collection.expectOptionNamedVisible("Renamed option")
  })

  test("admin can reorder filters", async ({ collection }) => {
    const seeded = await createCollectionWithTagCategories(
      [
        {
          id: crypto.randomUUID(),
          label: "First filter",
          isRequired: false,
          options: [option("A")],
        },
        {
          id: crypto.randomUUID(),
          label: "Second filter",
          isRequired: false,
          options: [option("B")],
        },
      ],
      siteId,
    )
    await collection.gotoIndex(siteId, seeded.indexPageId)

    // Arrange
    await collection.openFilters()
    await collection.expectFilterOrder(["First filter", "Second filter"])

    // Act
    await collection.reorderFirstFilterDown()
    await collection.saveFilters()

    // Assert
    await expectDraftIndexPage(seeded.indexPageId).toMatchObject({
      tagCategories: [{ label: "Second filter" }, { label: "First filter" }],
    })
  })

  test("admin can reorder options", async ({ collection }) => {
    const seeded = await createCollectionWithTagCategories(
      [
        {
          id: crypto.randomUUID(),
          label: "Topic",
          isRequired: false,
          options: [option("First option"), option("Second option")],
        },
      ],
      siteId,
    )
    await collection.gotoIndex(siteId, seeded.indexPageId)

    // Arrange
    await collection.openFilters()
    await collection.openFilterNamed("Topic")
    await collection.expectOptionOrder(["First option", "Second option"])

    // Act
    await collection.reorderFirstOptionDown()
    await collection.expectOptionOrder(["Second option", "First option"])
    await collection.saveFilters()

    // Assert
    await expectDraftIndexPage(seeded.indexPageId).toMatchObject({
      tagCategories: [
        {
          options: [{ label: "Second option" }, { label: "First option" }],
        },
      ],
    })
  })

  test("duplicate filter names show a validation error", async ({
    collection,
  }) => {
    const { indexPage } = await seedCollection({ siteId })
    await collection.gotoIndex(siteId, indexPage.id)

    // Arrange
    await collection.openFilters()
    await collection.addFilter()
    await collection.returnToFilters()
    await collection.addFilter()
    await collection.returnToFilters()

    // Act / Assert — live caption on the list; drawer Save stays enabled
    // because duplicates are not AJV errors.
    await collection.expectFilterNameError(
      "A filter with this name already exists.",
    )
  })

  test("blank filter names disable drawer save", async ({ collection }) => {
    const { indexPage } = await seedCollection({ siteId })
    await collection.gotoIndex(siteId, indexPage.id)

    // Arrange
    await collection.openFilters()
    await collection.addFilter()

    // Act
    await collection.fillFilterName("")

    // Assert
    await collection.expectDrawerSaveDisabled()
  })

  test("duplicate option names show a validation error", async ({
    collection,
  }) => {
    const { indexPage } = await seedCollection({ siteId })
    await collection.gotoIndex(siteId, indexPage.id)

    // Arrange
    await collection.openFilters()
    await collection.addFilter()
    await collection.fillFilterName("Topic")
    await collection.addOption()
    await collection.addOption()
    await collection.renameOptionAtIndex(0, "Same name")
    await collection.openOptionInlineEdit(1)

    // Act
    await collection.fillOptionName(1, "Same name")

    // Assert
    await collection.expectOptionNameError(
      "An option with this name already exists.",
    )
    await collection.expectInlineOptionSaveDisabled()
  })

  test("blank option names show a validation error", async ({ collection }) => {
    const { indexPage } = await seedCollection({ siteId })
    await collection.gotoIndex(siteId, indexPage.id)

    // Arrange
    await collection.openFilters()
    await collection.addFilter()
    await collection.fillFilterName("Topic")
    await collection.addOption()
    await collection.openOptionInlineEdit(0)

    // Act
    await collection.fillOptionName(0, "")

    // Assert
    await collection.expectOptionNameError("Option name cannot be empty.")
    await collection.expectInlineOptionSaveDisabled()
  })

  test("deleting an unused option can be cancelled", async ({ collection }) => {
    const unused = option("Unused option")
    const kept = option("Kept option")
    const seeded = await createCollectionWithTagCategories(
      [
        {
          id: crypto.randomUUID(),
          label: "Topic",
          isRequired: false,
          options: [unused, kept],
        },
      ],
      siteId,
    )
    await collection.gotoIndex(siteId, seeded.indexPageId)

    // Arrange
    await collection.openFilters()
    await collection.openFilterNamed("Topic")

    // Act
    await collection.openOptionActions(1)
    await collection.clickDeleteOptionMenuItem()
    await collection.cancelDeleteOption()

    // Assert
    await collection.expectOptionNamedVisible("Unused option")
  })

  test("deleting an unused option can be confirmed", async ({ collection }) => {
    const unused = option("Unused option")
    const kept = option("Kept option")
    const seeded = await createCollectionWithTagCategories(
      [
        {
          id: crypto.randomUUID(),
          label: "Topic",
          isRequired: false,
          options: [unused, kept],
        },
      ],
      siteId,
    )
    await collection.gotoIndex(siteId, seeded.indexPageId)

    // Arrange
    await collection.openFilters()
    await collection.openFilterNamed("Topic")

    // Act
    await collection.openOptionActions(1)
    await collection.clickDeleteOptionMenuItem()
    await collection.confirmDeleteOption()

    // Assert
    await collection.expectOptionNamedHidden("Unused option")
    await collection.expectOptionNamedVisible("Kept option")
  })

  test("deleting a used option shows its usage count and removes it from items", async ({
    collection,
    editor,
  }) => {
    const used = option("Used option")
    const kept = option("Other option")
    const categoryId = crypto.randomUUID()
    const seeded = await createCollectionWithTagCategories(
      [
        {
          id: categoryId,
          label: "Topic",
          isRequired: false,
          options: [used, kept],
        },
      ],
      siteId,
    )
    const taggedPage = await createCollectionPage({
      collectionId: seeded.collectionId,
      siteId,
      tagged: [used.id],
    })
    await collection.gotoIndex(siteId, seeded.indexPageId)

    // Arrange
    await collection.openFilters()
    await collection.openFilterNamed("Topic")

    // Act
    await collection.openOptionActions(1)
    await collection.clickDeleteOptionMenuItem()
    await collection.expectUsedOptionWarning(1)
    await collection.confirmDeleteOption()
    await collection.saveFilters()
    await editor.clickPublish()
    await editor.expectPublishedToast()

    await editor.gotoPage(siteId, taggedPage.id)
    await collection.openArticleHeader()
    await collection.openTagCategory("Topic")

    // Assert — deleted option is gone on the page that originally used it
    await collection.expectTagOptionHidden("Used option")
    await collection.expectTagOptionVisible("Other option")

    const collectionPage = await createCollectionPage({
      collectionId: seeded.collectionId,
      siteId,
    })
    await editor.gotoPage(siteId, collectionPage.id)
    await collection.openArticleHeader()
    await collection.openTagCategory("Topic")

    // Assert — deleted option is not offered on new pages either
    await collection.expectTagOptionHidden("Used option")
    await collection.expectTagOptionVisible("Other option")
  })

  test("deleting a used filter requires confirmation and shows a usage warning", async ({
    collection,
  }) => {
    const used = option("Used option")
    const seeded = await createCollectionWithTagCategories(
      [
        {
          id: crypto.randomUUID(),
          label: "Topic",
          isRequired: false,
          options: [used],
        },
      ],
      siteId,
    )
    await createCollectionPage({
      collectionId: seeded.collectionId,
      siteId,
      tagged: [used.id],
    })
    await collection.gotoIndex(siteId, seeded.indexPageId)

    // Arrange
    await collection.openFilters()

    // Act
    await collection.openFilterActions(1)
    await collection.clickDeleteFilterMenuItem()
    await collection.expectUsedFilterWarning(1)
    await collection.confirmDeleteFilter()
    await collection.saveFilters()

    // Assert
    await expectDraftIndexPage(seeded.indexPageId).toMatchObject({
      tagCategories: [],
    })
  })

  test("deleting a filter with many options shows the large-usage warning", async ({
    collection,
  }) => {
    const options = Array.from(
      { length: MAX_TAG_OPTION_IDS_FOR_USAGE_COUNT + 1 },
      (_, i) => option(`Option ${i + 1}`),
    )
    const seeded = await createCollectionWithTagCategories(
      [
        {
          id: crypto.randomUUID(),
          label: "Huge filter",
          isRequired: false,
          options,
        },
      ],
      siteId,
    )
    await collection.gotoIndex(siteId, seeded.indexPageId)

    // Arrange / Act
    await collection.openFilters()
    await collection.openFilterActions(1)
    await collection.clickDeleteFilterMenuItem()

    // Assert
    await collection.expectLargeUsageWarning()
  })

  test("failed usage-count lookups fall back to the undo warning", async ({
    page,
    collection,
  }) => {
    const seeded = await createCollectionWithTagCategories(
      [
        {
          id: crypto.randomUUID(),
          label: "Topic",
          isRequired: false,
          options: [option("Any option")],
        },
      ],
      siteId,
    )
    await failTagOptionsUsageCount(page)
    await collection.gotoIndex(siteId, seeded.indexPageId)

    // Arrange / Act
    await collection.openFilters()
    await collection.openFilterNamed("Topic")
    await collection.openOptionActions(1)
    await collection.clickDeleteOptionMenuItem()

    // Assert
    await collection.expectUsageCountFallback()
  })
})
