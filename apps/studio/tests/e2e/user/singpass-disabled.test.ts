import { SINGPASS_DISABLED_ERROR_MESSAGE } from "~/constants/customErrorMessage"
import { IS_SINGPASS_ENABLED_FEATURE_KEY } from "~/lib/growthbook"
import { TEST_EMAILS, roleTag } from "~e2e/fixtures/auth"
import { inviteCollaborator } from "~e2e/fixtures/helpers"
import { setOfflineGrowthBookFeature } from "~e2e/fixtures/network"
import { provisionE2ESite } from "~e2e/fixtures/site"
import {
  ensureUserOnboarded,
  uniqueInviteeEmail,
  expectUserRoleOnSite,
} from "~e2e/fixtures/user"
import { test } from "~e2e/test"
import { RoleType } from "~prisma/generated/generatedEnums"

let siteId: number

test.describe("admin", { tag: roleTag("admin") }, () => {
  test.beforeAll(async () => {
    const site = await provisionE2ESite({ roles: [RoleType.Admin] })
    siteId = site.siteId
  })

  test.beforeEach(async () => {
    await ensureUserOnboarded(TEST_EMAILS.admin)
  })

  test("add, edit, remove, and resend controls are disabled with an explanation when Singpass is unavailable", async ({
    page,
    users,
  }) => {
    const inviteeEmail = uniqueInviteeEmail()

    // Arrange
    await inviteCollaborator(page, {
      email: inviteeEmail,
      role: "Editor",
      siteId,
    })
    await expectUserRoleOnSite(siteId, inviteeEmail).toBe("Editor")
    await users.goto(siteId)
    await setOfflineGrowthBookFeature(
      page,
      IS_SINGPASS_ENABLED_FEATURE_KEY,
      false,
    )

    // Assert
    await users.expectCannotAddNewUser()
    await users.expectAddNewUserDisabledExplanation(
      SINGPASS_DISABLED_ERROR_MESSAGE,
    )
    await users.expectAllRowActionsDisabled(inviteeEmail)
  })
})
