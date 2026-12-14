import {
  roleTag,
  TEST_EMAILS,
  withSeededPageEditorAsRole,
} from "~e2e/helpers/auth"
import {
  SEEDED_CALLOUT_BLOCK_LABEL,
  SEEDED_PROSE_BLOCK_LABEL,
  seedFolderWithPage,
} from "~e2e/helpers/resource.factory"
import { provisionE2ESite } from "~e2e/helpers/site.factory"
import { ensureUserOnboarded } from "~e2e/helpers/user.factory"
import { test } from "~e2e/test"
import { RoleType } from "~prisma/generated/generatedEnums"

let siteId: number

test.beforeAll(async () => {
  const site = await provisionE2ESite({ roles: [RoleType.Admin] })
  siteId = site.siteId
})

test.describe("admin", { tag: roleTag("admin") }, () => {
  test.beforeEach(async () => {
    await ensureUserOnboarded(TEST_EMAILS.admin)
  })

  test("a session reordering from stale state gets a conflict toast and rolls back, after another session's reorder already saved", async ({
    editor: session1,
    browser,
  }) => {
    // Arrange
    const { page: seededPage } = await seedFolderWithPage({ siteId })
    await session1.open(siteId, seededPage.id)

    await withSeededPageEditorAsRole(
      browser,
      "admin",
      siteId,
      seededPage.id,
      async ({ editor: session2 }) => {
        // Arrange
        await session1.reorderBlockDownAndWaitForPersist(
          SEEDED_PROSE_BLOCK_LABEL,
        )

        // Act
        await session2.reorderBlockDown(SEEDED_PROSE_BLOCK_LABEL)

        // Assert
        await session2.expectReorderConflictToast()
        await session2.expectBlockOrder([
          SEEDED_PROSE_BLOCK_LABEL,
          SEEDED_CALLOUT_BLOCK_LABEL,
        ])
      },
    )
  })
})
