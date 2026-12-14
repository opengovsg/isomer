import { roleTag, TEST_EMAILS } from "~e2e/fixtures/auth"
import { inviteCollaborator } from "~e2e/fixtures/helpers"
import { provisionE2ESite } from "~e2e/fixtures/site"
import {
  deleteUsersByEmail,
  ensureUserOnboarded,
  expectUserRoleOnSite,
  seedLoggedInEditorOnSite,
  uniqueInviteeEmail,
} from "~e2e/fixtures/user"
import { test } from "~e2e/test"
import { RoleType } from "~prisma/generated/generatedEnums"

let siteId: number
let inviteeEmail: string | undefined
let loggedInEmail: string | undefined

test.describe("admin", { tag: roleTag("admin") }, () => {
  test.beforeAll(async () => {
    const site = await provisionE2ESite({ roles: [RoleType.Admin] })
    siteId = site.siteId
  })

  test.beforeEach(async () => {
    await ensureUserOnboarded(TEST_EMAILS.admin)
  })

  test.afterEach(async () => {
    await deleteUsersByEmail(inviteeEmail, loggedInEmail)
  })

  test("admin can resend an invite to a pending user", async ({
    page,
    users,
  }) => {
    inviteeEmail = uniqueInviteeEmail()

    // Arrange
    await inviteCollaborator(page, {
      email: inviteeEmail,
      role: "Editor",
      siteId,
    })
    await expectUserRoleOnSite(siteId, inviteeEmail).toBe("Editor")
    await users.goto(siteId)

    // Act
    await users.clickResendInvite(inviteeEmail)

    // Assert
    await users.expectResendInviteToast(inviteeEmail)
  })

  test("admin does not see Resend invite for a user who has logged in", async ({
    users,
  }) => {
    // Arrange
    const { email } = await seedLoggedInEditorOnSite({ siteId })
    loggedInEmail = email
    await expectUserRoleOnSite(siteId, email).toBe("Editor")
    await users.goto(siteId)

    // Assert
    await users.expectResendInviteNotVisible(email)
  })
})
