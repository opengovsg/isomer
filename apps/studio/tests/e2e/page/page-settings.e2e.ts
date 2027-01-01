import crypto from "crypto"
import { roleTag, TEST_EMAILS } from "~e2e/helpers/auth"
import {
  expectResourcePermalink,
  expectResourceTitle,
} from "~e2e/helpers/resource.expect"
import { seedRootPage } from "~e2e/helpers/resource.factory"
import { provisionE2ESite } from "~e2e/helpers/site.factory"
import { getE2EUserId } from "~e2e/helpers/user.db"
import { ensureUserOnboarded } from "~e2e/helpers/user.factory"
import { test } from "~e2e/test"
import { ResourceState, RoleType } from "~prisma/generated/generatedEnums"

let siteId: number

test.beforeAll(async () => {
  const site = await provisionE2ESite({
    roles: [RoleType.Admin, RoleType.Editor, RoleType.Publisher],
  })
  siteId = site.siteId
})

test.describe("admin", { tag: roleTag("admin") }, () => {
  test.beforeEach(async () => {
    await ensureUserOnboarded(TEST_EMAILS.admin)
  })

  test("admin can update draft page title via PageSettingsModal", async ({
    dashboard,
    pageSettings,
  }) => {
    // Arrange
    const pageTitle = `Settings Draft Page ${crypto.randomUUID().slice(0, 8)}`
    const { page: seededPage } = await seedRootPage({
      siteId,
      pageTitle,
    })
    const newTitle = `Renamed ${crypto.randomUUID().slice(0, 8)}`

    // Act
    await dashboard.gotoSite(siteId)
    await dashboard.openPageSettings(pageTitle)

    await pageSettings.expectLoaded()
    await pageSettings.fillTitle(newTitle)
    await pageSettings.saveDraft()

    // Assert
    await expectResourceTitle(seededPage.id).toBe(newTitle)
  })

  test("admin does not see redirect option when changing permalink on a draft page", async ({
    dashboard,
    pageSettings,
  }) => {
    // Arrange
    const pageTitle = `Settings Draft Permalink ${crypto.randomUUID().slice(0, 8)}`
    const { page: seededPage } = await seedRootPage({
      siteId,
      pageTitle,
    })
    const newPermalink = `renamed-${crypto.randomUUID().slice(0, 8)}`

    // Act
    await dashboard.gotoSite(siteId)
    await dashboard.openPageSettings(pageTitle)

    await pageSettings.fillPermalink(newPermalink)
    await pageSettings.expectRedirectOptionHidden()
    await pageSettings.closeWithoutSaving()

    // Assert
    await expectResourcePermalink(seededPage.id).toBe(seededPage.permalink)
  })

  test("admin sees redirect option when changing permalink on a published page", async ({
    dashboard,
    pageSettings,
  }) => {
    // Arrange
    const pageTitle = `Settings Published Page ${crypto.randomUUID().slice(0, 8)}`
    const publisherId = await getE2EUserId(TEST_EMAILS.publisher)
    const { page: seededPage } = await seedRootPage({
      siteId,
      pageTitle,
      state: ResourceState.Published,
      userId: publisherId,
    })
    const newPermalink = `renamed-${crypto.randomUUID().slice(0, 8)}`

    // Act
    await dashboard.gotoSite(siteId)
    await dashboard.openPageSettings(pageTitle)

    await pageSettings.fillPermalink(newPermalink)
    await pageSettings.expectRedirectOptionVisible()
    await pageSettings.saveAndPublish()

    // Assert
    await expectResourcePermalink(seededPage.id).toBe(newPermalink)
  })
})

test.describe("editor", { tag: roleTag("editor") }, () => {
  test.beforeEach(async () => {
    await ensureUserOnboarded(TEST_EMAILS.editor)
  })

  test("editor can save draft page title via PageSettingsModal", async ({
    dashboard,
    pageSettings,
  }) => {
    // Arrange
    const pageTitle = `Editor Draft Page ${crypto.randomUUID().slice(0, 8)}`
    const { page: seededPage } = await seedRootPage({
      siteId,
      pageTitle,
    })
    const newTitle = `Editor Renamed ${crypto.randomUUID().slice(0, 8)}`

    // Act
    await dashboard.gotoSite(siteId)
    await dashboard.openPageSettings(pageTitle)

    await pageSettings.expectLoaded()
    await pageSettings.expectSaveButtonVisible()
    await pageSettings.fillTitle(newTitle)
    await pageSettings.saveDraft()

    // Assert
    await expectResourceTitle(seededPage.id).toBe(newTitle)
  })

  test("editor can update published page title via PageSettingsModal", async ({
    dashboard,
    pageSettings,
  }) => {
    // Arrange
    const pageTitle = `Editor Published Page ${crypto.randomUUID().slice(0, 8)}`
    const publisherId = await getE2EUserId(TEST_EMAILS.publisher)
    const { page: seededPage } = await seedRootPage({
      siteId,
      pageTitle,
      state: ResourceState.Published,
      userId: publisherId,
    })
    const newTitle = `Editor Published Renamed ${crypto.randomUUID().slice(0, 8)}`

    // Act
    await dashboard.gotoSite(siteId)
    await dashboard.openPageSettings(pageTitle)

    await pageSettings.expectLoaded()
    await pageSettings.fillTitle(newTitle)
    await pageSettings.saveAndPublish()

    // Assert
    await expectResourceTitle(seededPage.id).toBe(newTitle)
  })
})
