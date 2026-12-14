import { roleTag, TEST_EMAILS } from "~e2e/fixtures/auth"
import { inviteCollaborator } from "~e2e/fixtures/helpers"
import { provisionE2ESite } from "~e2e/fixtures/site"
import {
  deleteUsersByEmail,
  ensureUserOnboarded,
  expectUserAbsentOnSite,
  expectUserRoleOnSite,
  uniqueInviteeEmail,
} from "~e2e/fixtures/user"
import { test } from "~e2e/test"
import { RoleType } from "~prisma/generated/generatedEnums"

let siteId: number
let inviteeEmail: string

test.describe("admin", { tag: roleTag("admin") }, () => {
  test.beforeAll(async () => {
    const site = await provisionE2ESite({ roles: [RoleType.Admin] })
    siteId = site.siteId
  })

  test.beforeEach(async () => {
    await ensureUserOnboarded(TEST_EMAILS.admin)
  })

  test.afterEach(async () => {
    await deleteUsersByEmail(inviteeEmail)
  })

  test("admin can remove a collaborator via RemoveUserModal", async ({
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
    await users.expectUserInTable(inviteeEmail)

    // Act
    await users.openRemoveUserAccess(inviteeEmail)
    await users.confirmRemoveUser()

    // Assert
    await users.expectRemovedFromSiteToast(inviteeEmail)
    await users.expectUserNotInTable(inviteeEmail)
    await expectUserAbsentOnSite(siteId, inviteeEmail).toBeNull()
  })

  test("admin can cancel RemoveUserModal without removing the collaborator", async ({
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
    await users.openRemoveUserAccess(inviteeEmail)
    await users.cancelRemoveUser()

    // Assert
    await users.expectUserInTable(inviteeEmail)
    await users.expectUserRole(inviteeEmail, "Editor")
    await expectUserRoleOnSite(siteId, inviteeEmail).toBe("Editor")
  })
})
