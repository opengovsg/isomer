import { expect, type Page } from "@playwright/test"

export class PageEditorPO {
  constructor(private readonly page: Page) {}

  async gotoPage(siteId: number, pageId: string) {
    await this.page.goto(`/sites/${siteId}/pages/${pageId}`)
    // Wait until the editor route matches this page id (guards against redirects).
    await this.page.waitForURL(new RegExp(`/sites/${siteId}/pages/${pageId}`))
  }

  /** Open a page in the editor and wait for it to load. */
  async open(siteId: number, pageId: string) {
    await this.gotoPage(siteId, pageId)
    await this.expectLoaded()
  }

  async expectLoaded() {
    await expect(
      this.page.getByRole("link", { name: "Meta Settings" }),
    ).toBeVisible()
  }

  async reload() {
    await this.page.reload()
  }

  /**
   * Opens a root-drawer block by its accessible name, then fills the first
   * textbox in the block editor. Label examples: "Content page header",
   * "Test block" (seeded prose preview text).
   */
  async fillBlock(label: string, text: string) {
    // Block buttons in the root drawer use mixed casing ("Article page header"
    // vs "This is a prose block") — case-insensitive match on the label arg.
    await this.page
      .getByRole("button", { name: new RegExp(label, "i") })
      .click({ force: true })
    await this.page.getByRole("textbox").first().fill(text)
  }

  async saveBlockChanges() {
    await this.page.getByRole("button", { name: "Save changes" }).click()
    await expect(this.page.getByText(/Changes saved/)).toBeVisible()
  }

  async editProseBlock(previewLabel: string, text: string) {
    await this.fillBlock(previewLabel, text)
    await this.saveBlockChanges()
  }

  async addTextBlock() {
    await this.page.getByRole("button", { name: "Add block" }).click()
    // Add-block catalog row: visible label is "Text" plus the description suffix.
    await this.page
      .getByRole("button", { name: /^Text Add text, links, lists/i })
      .click()
  }

  async addAndFillTextBlock(text: string) {
    await this.addTextBlock()
    await this.page.getByRole("textbox").first().fill(text)
    await this.saveBlockChanges()
  }

  async expectBlockPreview(text: string) {
    // Drawer block buttons mirror fillBlock's case-insensitive label match.
    await expect(
      this.page.getByRole("button", { name: new RegExp(text, "i") }),
    ).toBeVisible()
  }

  async editArticleHeaderSummary(summary: string) {
    await this.page
      .getByRole("button", { name: "Article page header" })
      .click({ force: true })
    await this.page.getByLabel("Article summary").fill(summary)
    await this.saveBlockChanges()
  }

  async expectArticleHeaderSummary(summary: string) {
    await this.page
      .getByRole("button", { name: "Article page header" })
      .click({ force: true })
    await expect(this.page.getByLabel("Article summary")).toHaveValue(summary)
  }

  private publishOptionsButton() {
    return this.page.getByRole("button", {
      name: "Publish options",
      exact: true,
    })
  }

  async clickPublish() {
    await this.publishOptionsButton().click()
    await this.page.getByRole("button", { name: "Publish now" }).click()
  }

  async expectPublishConfirmationHidden() {
    await expect(this.page.getByText("Publish this page?")).not.toBeVisible()
  }

  async expectPublishConflictAtPermalink(fullPermalink: string) {
    await expect(
      this.page.getByText(
        `Can't publish — a redirect already exists at ${fullPermalink}. Remove it on the Redirections page first.`,
      ),
    ).toBeVisible()
    await this.expectPublishConfirmationHidden()
  }

  async cancelPublishConfirmation() {
    await this.publishOptionsButton().click()
    await this.page.getByRole("button", { name: "No, don't publish" }).click()
    await this.expectPublishConfirmationHidden()
  }

  async expectPublishedToast() {
    await this.page
      .getByText("Page published successfully")
      .first()
      .waitFor({ state: "visible" })
  }

  async expectPublishButtonVisible() {
    await expect(this.publishOptionsButton()).toBeVisible()
  }

  async expectPublishButtonDisabled() {
    await expect(this.publishOptionsButton()).toBeDisabled()
  }

  async expectPublishButtonEnabled() {
    await expect(this.publishOptionsButton()).toBeEnabled()
  }

  async expectScheduleOptionsDisabled() {
    // Scheduling is inside the Publish options modal. Editors cannot open it.
    await expect(this.publishOptionsButton()).toBeDisabled()
  }

  async openScheduleModal() {
    const publish = this.publishOptionsButton()
    await expect(publish).toBeVisible()
    await expect(publish).toBeEnabled()
    await publish.click()
    await expect(this.page.getByText("Publish this page?")).toBeVisible()
    // Chakra's useRadio marks the visible card aria-hidden, so the radio
    // input has an empty accessible name. Click the visible label instead.
    await this.page.getByText("Publish later", { exact: true }).click()
    await expect(
      this.page.getByRole("button", { name: /Select from date picker/i }),
    ).toBeVisible()
  }

  /** `timeLabel` is a 12-hour clock label such as "9:00 AM" or "5:00 PM".
   * TimeSelect renders zero-padded options ("09:00 AM", "05:00 PM"). Pass a
   * different label than a prior call to reschedule to a distinct time. */
  async schedulePublishForToday(timeLabel = "5:00 PM") {
    // TimeSelect lists zero-padded hours ("05:00 PM"); pad a single leading digit.
    const optionLabel = timeLabel.replace(/^(\d):/, "0$1:")
    await this.page
      .getByRole("button", { name: /Select from date picker/i })
      .click()
    await this.page
      .getByRole("button", { name: "Focus on today's date" })
      .click()
    // The "Select time" placeholder sits under the react-select control,
    // which intercepts the click. Name the combobox: the open date picker
    // also exposes month and year comboboxes.
    await this.page.getByRole("combobox", { name: "Time" }).click()
    await this.page
      .getByRole("option", { name: optionLabel, exact: true })
      .click()
    await this.page.getByRole("button", { name: "Schedule publish" }).click()
  }

  async expectScheduledSuccessfully(expectedTimeLabel?: string) {
    const scheduleAlert = expectedTimeLabel
      ? this.page.getByText(
          new RegExp(
            `scheduled to publish on.*${expectedTimeLabel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`,
            "i",
          ),
        )
      : this.page.getByText("scheduled to publish on").first()
    await expect(scheduleAlert).toBeVisible()
  }

  async expectCancelScheduleVisible() {
    // The header indicator and the editing lock both render this button
    // once a publish is scheduled.
    await expect(this.cancelScheduleButton()).toBeVisible()
  }

  private cancelScheduleButton() {
    return this.page.getByRole("button", { name: "Cancel schedule" }).first()
  }

  async cancelSchedule() {
    await this.cancelScheduleButton().click()
    await this.page
      .getByRole("button", { name: "Yes, cancel the schedule" })
      .click()
    await expect(
      this.page.getByText("Schedule cancelled successfully"),
    ).toBeVisible()
  }

  async expectScheduledEditingRestrictionBanner() {
    await expect(
      this.page.getByText(
        "This page is scheduled for publishing. To make changes, cancel the schedule first.",
      ),
    ).toBeVisible()
  }

  private moreActionsButton() {
    return this.page.getByRole("button", { name: "More actions" })
  }

  async openUnpublishModal() {
    await this.moreActionsButton().click()
    await this.page.getByRole("button", { name: "Unpublish page" }).click()
  }

  async unpublishNow() {
    // No default mode on the modal, so pick "now" explicitly by clicking its
    // option card (the radio input is visually hidden inside the label).
    await this.page
      .locator("label")
      .filter({ hasText: "Unpublish now" })
      .click()
    await this.page.getByRole("button", { name: "Unpublish now" }).click()
  }

  async expectUnpublishedToast() {
    await expect(
      this.page.getByText("Page unpublished successfully"),
    ).toBeVisible()
  }

  /** Schedules the unpublish for `date` at the 11:00 AM slot. Use a far-future
   * date so that slot is always past the schedule lead time. */
  async scheduleUnpublishFor(date: Date) {
    await this.page
      .locator("label")
      .filter({ hasText: "Unpublish later" })
      .click()
    const dd = String(date.getDate()).padStart(2, "0")
    const mm = String(date.getMonth() + 1).padStart(2, "0")
    await this.page
      .getByRole("textbox", { name: "Date" })
      .fill(`${dd}/${mm}/${date.getFullYear()}`)
    // TimeSelect is a react-select; scope the combobox to the modal dialog.
    await this.page.getByRole("dialog").getByRole("combobox").click()
    await this.page.getByRole("option", { name: "11:00 AM" }).click()
    await this.page.getByRole("button", { name: "Schedule unpublish" }).click()
  }

  async expectScheduledUnpublishToast() {
    await expect(
      this.page.getByText(/scheduled to unpublish on/i),
    ).toBeVisible()
  }

  async expectUnpublishBlockedByLiveChildren() {
    await this.moreActionsButton().click()
    // The block is driven by a live child, not the landing page itself, so the
    // action is offered-but-disabled with a reason naming live children.
    await expect(
      this.page.getByText(/child pages that are or will be live/i),
    ).toBeVisible()
    await expect(
      this.page.getByRole("button", { name: "Unpublish page" }),
    ).toBeDisabled()
  }
}
