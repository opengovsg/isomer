import crypto from "crypto"
import { TEST_EMAILS, roleTag } from "~e2e/helpers/auth"
import { expectResourceByTitleMatches } from "~e2e/helpers/resource.expect"
import { seedFolder } from "~e2e/helpers/resource.factory"
import { provisionE2ESite } from "~e2e/helpers/site.factory"
import { ensureUserOnboarded } from "~e2e/helpers/user.factory"
import { test } from "~e2e/test"
import { RoleType } from "~prisma/generated/generatedEnums"

const UNIQUE_TITLE = () => `E2E Test Page ${crypto.randomUUID().slice(0, 8)}`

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

  test("admin can create a new page via the wizard", async ({
    editor,
    dashboard,
  }) => {
    // Arrange
    const title = UNIQUE_TITLE()

    // Act
    await dashboard.createPageViaWizard({
      startUrl: `/sites/${siteId}`,
      title,
      siteId,
    })
    await editor.expectLoaded()

    // Assert
    await expectResourceByTitleMatches(
      { siteId, title },
      {
        state: "Draft",
        type: "Page",
        parentId: null,
      },
    )
  })
})

test.describe("publisher", { tag: roleTag("publisher") }, () => {
  test.beforeEach(async () => {
    await ensureUserOnboarded(TEST_EMAILS.publisher)
  })

  test("publisher sees a disabled Create new button on the site root", async ({
    dashboard,
  }) => {
    // Arrange / Act
    await dashboard.gotoSite(siteId)

    // Assert
    await dashboard.expectCreateButtonDisabledAtSiteRoot()
  })
})

test.describe("editor", { tag: roleTag("editor") }, () => {
  test.beforeEach(async () => {
    await ensureUserOnboarded(TEST_EMAILS.editor)
  })

  test("editor sees a disabled Create new button on the site root", async ({
    dashboard,
  }) => {
    // Arrange / Act
    await dashboard.gotoSite(siteId)

    // Assert
    await dashboard.expectCreateButtonDisabledAtSiteRoot()
  })
})

test.describe(
  "admin — create page in a subfolder",
  {
    tag: roleTag("admin"),
  },
  () => {
    let folderId: string

    test.beforeEach(async () => {
      await ensureUserOnboarded(TEST_EMAILS.admin)
      folderId = (await seedFolder({ siteId, folderTitle: "E2E Test Folder" }))
        .folder.id
    })

    test("admin can create a new page inside a folder", async ({
      dashboard,
    }) => {
      // Arrange
      const title = UNIQUE_TITLE()

      // Act
      await dashboard.createPageViaWizard({
        startUrl: `/sites/${siteId}/folders/${folderId}`,
        title,
        siteId,
      })

      // Assert
      await expectResourceByTitleMatches(
        { siteId, title },
        {
          state: "Draft",
          parentId: folderId,
        },
      )
    })
  },
)

test.describe(
  "publisher — create page in a subfolder",
  {
    tag: roleTag("publisher"),
  },
  () => {
    let folderId: string

    test.beforeEach(async () => {
      await ensureUserOnboarded(TEST_EMAILS.publisher)
      folderId = (await seedFolder({ siteId, folderTitle: "E2E Test Folder" }))
        .folder.id
    })

    test("publisher can create a new page inside a folder", async ({
      dashboard,
    }) => {
      // Arrange
      const title = UNIQUE_TITLE()

      // Act
      await dashboard.createPageViaWizard({
        startUrl: `/sites/${siteId}/folders/${folderId}`,
        title,
        siteId,
      })

      // Assert
      await expectResourceByTitleMatches(
        { siteId, title },
        {
          state: "Draft",
          parentId: folderId,
        },
      )
    })
  },
)

test.describe(
  "editor — create page in a subfolder",
  {
    tag: roleTag("editor"),
  },
  () => {
    let folderId: string

    test.beforeEach(async () => {
      await ensureUserOnboarded(TEST_EMAILS.editor)
      folderId = (await seedFolder({ siteId, folderTitle: "E2E Test Folder" }))
        .folder.id
    })

    test("editor can create a new page inside a folder", async ({
      dashboard,
    }) => {
      // Arrange
      const title = UNIQUE_TITLE()

      // Act
      await dashboard.createPageViaWizard({
        startUrl: `/sites/${siteId}/folders/${folderId}`,
        title,
        siteId,
      })

      // Assert
      await expectResourceByTitleMatches(
        { siteId, title },
        {
          state: "Draft",
          parentId: folderId,
        },
      )
    })
  },
)
