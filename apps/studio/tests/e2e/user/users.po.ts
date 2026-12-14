import { expect, type Page } from "@playwright/test"
import { hoverPosition } from "~e2e/helpers/locators.po"
import { type RoleType } from "~prisma/generated/generatedEnums"

export class UsersPO {
  constructor(private readonly page: Page) {}

  async goto(siteId: number) {
    await this.page.goto(`/sites/${siteId}/users`)
    await this.page.waitForURL(new RegExp(`/sites/${siteId}/users`))
  }

  addNewUserButton() {
    return this.page.getByRole("button", { name: "Add new user" })
  }

  async expectCannotAddNewUser() {
    await expect(this.addNewUserButton()).toBeDisabled()
  }

  async expectReadOnlyCollaboratorsDescription() {
    await expect(
      this.page.getByText("View users that work with you on this site."),
    ).toBeVisible()
  }

  async expectCollaboratorsPageHidden() {
    await expect(
      this.page.getByText("View users that work with you on this site."),
    ).toBeHidden()
  }

  async expectNoSiteAccessError() {
    await expect(
      this.page.getByText("You don't have access to edit this site."),
    ).toBeVisible()
  }

  async expectNoRowActionsMenus() {
    await expect(
      this.page.getByRole("button", { name: /Options for/ }),
    ).toHaveCount(0)
  }

  async openAddUser() {
    await this.addNewUserButton().click()
  }

  async openInviteModal(siteId: number) {
    await this.goto(siteId)
    await this.openAddUser()
  }

  async selectInviteRole(role: string) {
    await this.page.getByRole("button", { name: `${role} role` }).click()
  }

  async fillInviteForm(email: string, role: string) {
    await this.fillInviteEmail(email)
    await this.selectInviteRole(role)
  }

  async fillInviteEmail(email: string) {
    await this.page.getByLabel("Email address").fill(email)
  }

  async expectInviteRoleEnabled(role: string) {
    await expect(
      this.page.getByRole("button", { name: `${role} role` }),
    ).toBeEnabled()
  }

  async sendInvite() {
    const sendBtn = this.page.getByRole("button", { name: "Send invite" })
    await expect(sendBtn).toBeEnabled()
    await sendBtn.click()
    await expect(this.page.getByText(/Sent invite to/)).toBeVisible()
  }

  async submitInvite() {
    await this.page.getByRole("button", { name: "Send invite" }).click()
  }

  async expectCreateUserFailed(description: string | RegExp) {
    await expect(this.page.getByText("Failed to create user")).toBeVisible()
    await expect(this.page.getByText(description)).toBeVisible()
  }

  async expectNonGovSgWhitelistWarning() {
    await expect(
      this.page.getByText(
        "There are non-gov.sg domains that need to be whitelisted",
      ),
    ).toBeVisible()
  }

  async expectSendInviteDisabled() {
    await expect(
      this.page.getByRole("button", { name: "Send invite" }),
    ).toBeDisabled()
  }

  /**
   * Opens the row actions menu for the user whose email is shown in the table.
   * Locates by email (stable) rather than display name (local-part for invites).
   */
  async openUserMenu(email: string) {
    const row = this.page.getByRole("row").filter({ hasText: email })
    await row.getByRole("button", { name: /Options for/ }).click()
  }

  userRow(email: string) {
    return this.page.getByRole("row").filter({ hasText: email })
  }

  async expectNoActionsMenuForUser(email: string) {
    await expect(
      this.userRow(email).getByRole("button", { name: /Options for/ }),
    ).toHaveCount(0)
  }

  async openEditUser(email: string) {
    await this.openUserMenu(email)
    await this.page.getByRole("menuitem", { name: "Edit user" }).click()
  }

  async selectRoleInEditModal(role: string) {
    await this.page.getByRole("button", { name: `${role} role` }).click()
  }

  async expectAddAdminWarningVisible() {
    await expect(
      this.page.getByText(
        "You are adding a new admin to the website. An admin can make any change to the site content, settings, and users.",
      ),
    ).toBeVisible()
  }

  async saveUserChanges() {
    await this.page.getByRole("button", { name: "Save changes" }).click()
    await expect(this.page.getByText("Changes saved!")).toBeVisible()
  }

  async openRemoveUserAccess(email: string) {
    await this.openUserMenu(email)
    await this.page
      .getByRole("menuitem", { name: "Remove user access" })
      .click()
  }

  async confirmRemoveUser() {
    await this.page.getByRole("button", { name: "Remove user" }).click()
  }

  async cancelRemoveUser() {
    await this.page.getByRole("button", { name: "No, cancel" }).click()
  }

  async cancelEditUser() {
    await this.page.getByRole("button", { name: "Cancel" }).click()
  }

  async expectRemovedFromSiteToast(email: string) {
    await expect(
      this.page.getByText(`Removed ${email} from site.`),
    ).toBeVisible()
  }

  async clickResendInvite(email: string) {
    await this.openUserMenu(email)
    await this.page.getByRole("menuitem", { name: "Resend invite" }).click()
  }

  async expectResendInviteNotVisible(email: string) {
    await this.openUserMenu(email)
    await expect(
      this.page.getByRole("menuitem", { name: "Resend invite" }),
    ).toBeHidden()
  }

  async expectResendInviteToast(email: string) {
    await expect(this.page.getByText(`Invite resent to ${email}`)).toBeVisible()
  }

  async expectPendingInviteStatus(email: string) {
    const row = this.userRow(email)
    await expect(row.getByText("Waiting to accept invite")).toBeVisible()
  }

  async clickIsomerAdminsTab() {
    await this.page.getByRole("tab", { name: /Isomer admins/ }).click()
  }

  async expectIsomerAdminBanner() {
    await expect(
      this.page.getByText(
        "All Isomer Admins have access to your site and may make changes on your behalf.",
      ),
    ).toBeVisible()
  }

  async expectUserInTable(email: string) {
    await expect(this.userRow(email)).toBeVisible()
  }

  async expectUserNotInTable(email: string) {
    await expect(this.userRow(email)).toHaveCount(0)
  }

  async expectUserRole(email: string, role: string) {
    await expect(this.userRow(email)).toContainText(role)
  }

  tab(label: "Your users" | "Isomer admins") {
    return this.page.getByRole("tab", { name: new RegExp(`^${label}`) })
  }

  /** The tab's count badge renders right after its label. */
  async expectTabCount(label: "Your users" | "Isomer admins", count: number) {
    await expect(this.tab(label)).toHaveText(
      new RegExp(`^${label}\\s*${count}$`),
    )
  }

  async expectTabBadgeVisible(label: "Your users" | "Isomer admins") {
    await expect(this.tab(label)).toHaveText(new RegExp(`^${label}\\s*\\d+$`))
  }

  async expectAddUsersEmptyPromptHidden() {
    await expect(
      this.page.getByText("Add users to start working with you on this site"),
    ).toBeHidden()
  }

  /** Chakra keeps inactive tab panels in the DOM with `hidden`, which getByRole skips. */
  private activeTabPanel() {
    return this.page.getByRole("tabpanel")
  }

  paginationNav() {
    return this.activeTabPanel().getByRole("navigation", {
      name: "Pagination",
    })
  }

  async expectNoPagination() {
    await expect(this.paginationNav()).toHaveCount(0)
  }

  async expectCurrentPage(pageNumber: number) {
    await expect(
      this.paginationNav().getByRole("button", {
        name: String(pageNumber),
        exact: true,
      }),
    ).toHaveAttribute("aria-current", "page")
  }

  async expectPreviousPageDisabled() {
    await expect(
      this.paginationNav().getByRole("button", { name: "Previous page" }),
    ).toBeDisabled()
  }

  async expectNextPageDisabled() {
    await expect(
      this.paginationNav().getByRole("button", { name: "Next page" }),
    ).toBeDisabled()
  }

  async goToNextPage() {
    await this.paginationNav()
      .getByRole("button", { name: "Next page" })
      .click()
  }

  async goToPreviousPage() {
    await this.paginationNav()
      .getByRole("button", { name: "Previous page" })
      .click()
  }

  /**
   * Asserts visible table body rows match `emails` in order (server sorts by
   * email ascending). Scoped to the active tab panel.
   */
  async expectUsersOnCurrentPage(emails: readonly string[]) {
    const rows = this.activeTabPanel()
      .getByRole("row")
      .filter({ has: this.page.getByRole("cell") })
    await expect(rows).toHaveCount(emails.length)
    await expect(rows).toContainText([...emails])
  }

  async expectAddNewUserDisabledExplanation(explanation: string | RegExp) {
    // The disabled button does not receive pointer events, so hovering its
    // position lands on the tooltip trigger span wrapped around it.
    await hoverPosition(this.addNewUserButton())
    await expect(this.page.getByText(explanation)).toBeVisible()
  }

  /** Opens the row menu once and asserts every action item is disabled. */
  async expectAllRowActionsDisabled(email: string) {
    await this.openUserMenu(email)
    await expect(
      this.page.getByRole("menuitem", { name: "Edit user" }),
    ).toBeDisabled()
    await expect(
      this.page.getByRole("menuitem", { name: "Resend invite" }),
    ).toBeDisabled()
    await expect(
      this.page.getByRole("menuitem", { name: "Remove user access" }),
    ).toBeDisabled()
  }

  async inviteCollaborator({
    email,
    role,
    siteId,
  }: {
    email: string
    role: RoleType
    siteId: number
  }) {
    await this.openInviteModal(siteId)
    await this.fillInviteForm(email, role)
    await this.sendInvite()
  }
}
