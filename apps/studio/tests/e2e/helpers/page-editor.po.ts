import { expect, type Page } from "@playwright/test"
import { toastWithText } from "~e2e/helpers/toast.po"

const RAW_JSON_EDITOR_COMBO = [
  "ArrowUp",
  "ArrowUp",
  "ArrowDown",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ArrowLeft",
  "ArrowRight",
  "b",
  "a",
] as const

export class PageEditorPO {
  constructor(private readonly page: Page) {}

  async gotoPage(siteId: number, pageId: string) {
    await this.page.goto(`/sites/${siteId}/pages/${pageId}`)
    // Wait until the editor route matches this page id (guards against redirects).
    await this.page.waitForURL(new RegExp(`/sites/${siteId}/pages/${pageId}`))
  }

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
    await this.proseEditor().fill(text)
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
    await this.proseEditor().fill(text)
    await this.saveBlockChanges()
  }

  async expectProseTextboxContains(text: string) {
    await expect(this.proseEditor()).toContainText(text)
  }

  async expectBlockPreview(text: string) {
    // Drawer block buttons mirror fillBlock's case-insensitive label match.
    await expect(
      this.page.getByRole("button", { name: new RegExp(text, "i") }),
    ).toBeVisible()
  }

  #jsonFormsField(label: string) {
    return this.page.getByPlaceholder(label, { exact: true })
  }

  async editArticleHeaderSummary(summary: string) {
    await this.page
      .getByRole("button", { name: "Article page header" })
      .click({ force: true })
    await this.#jsonFormsField("Article summary").fill(summary)
    await this.saveBlockChanges()
  }

  async expectArticleHeaderSummary(summary: string) {
    await this.page
      .getByRole("button", { name: "Article page header" })
      .click({ force: true })
    await expect(this.#jsonFormsField("Article summary")).toHaveValue(summary)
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

  async expectReorderConflictToast() {
    await toastWithText(this.page, "Failed to update blocks").waitFor({
      state: "visible",
    })
    await expect(
      this.page.getByText(
        "Someone on your team has changed this page, refresh the page and try again",
      ),
    ).toBeVisible()
  }

  async cancelPublishConfirmation() {
    await this.publishOptionsButton().click()
    await this.page.getByRole("button", { name: "No, don't publish" }).click()
    await this.expectPublishConfirmationHidden()
  }

  async expectPublishedToast() {
    await toastWithText(this.page, "Page published successfully").waitFor({
      state: "visible",
    })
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

  previewFrame() {
    return this.page.frameLocator('[data-testid="preview-iframe"]')
  }

  async expectPreviewContains(
    text: string,
    options?: { exact?: boolean; timeout?: number },
  ) {
    await expect(
      this.previewFrame()
        .getByText(text, { exact: options?.exact })
        .filter({ hasText: text })
        .first(),
    ).toBeVisible({ timeout: options?.timeout })
  }

  /** `map`/`formsg` render a plain `<iframe title={title}>` directly (no
   * lazy-activation gate, unlike `video`) — matched on the `title` attribute
   * since iframes have no reliably queryable ARIA role across browsers. */
  async expectPreviewIframeTitle(title: string) {
    await expect(this.previewFrame().getByTitle(title)).toBeVisible()
  }

  async expectPreviewVideoPlayButtonVisible(title: string) {
    await expect(
      this.previewFrame().getByRole("button", { name: title }),
    ).toBeVisible()
  }

  /** `imagegallery` renders 3 default images sharing identical placeholder
   * `alt`/`caption` text, duplicated further across its main slideshow and
   * thumbnail strip — text/role-based matching on those would violate
   * Playwright's strict mode. The outer `<section role="region"
   * aria-label="Image gallery">` wrapper is unique and proves the block
   * rendered, which is all this smoke-level check needs. */
  async expectPreviewRegionVisible(name: string) {
    await expect(
      this.previewFrame().getByRole("region", { name }),
    ).toBeVisible()
  }

  async expectPreviewImageVisible(altText: string) {
    await expect(
      this.previewFrame().locator(`img[alt="${altText}"]`),
    ).toBeAttached()
  }

  async expectPreviewChildPageLink(childPageTitle: string) {
    await expect(
      this.previewFrame().getByRole("link", { name: childPageTitle }),
    ).toBeVisible()
  }

  async openAddBlockPicker() {
    await this.page.getByRole("button", { name: "Add block" }).click()
  }

  #blockPickerOption(label: string) {
    return this.page
      .getByRole("button")
      .filter({ has: this.page.getByText(label, { exact: true }) })
  }

  async addBlockByLabel(label: string) {
    await this.openAddBlockPicker()
    await this.#blockPickerOption(label).click()
  }

  async expectBlockPickerOptionVisible(label: string) {
    await expect(this.#blockPickerOption(label)).toBeVisible()
  }

  async expectBlockPickerOptionHidden(label: string) {
    await expect(this.#blockPickerOption(label)).toHaveCount(0)
  }

  async closeBlockPicker() {
    await this.page.getByRole("button", { name: "Cancel" }).click()
  }

  async openBlockEditor(previewLabel: string | RegExp) {
    const name =
      typeof previewLabel === "string"
        ? new RegExp(previewLabel, "i")
        : previewLabel
    await this.page.getByRole("button", { name }).click({ force: true })
  }

  async fillFormFieldByLabel(label: string, text: string) {
    await this.#jsonFormsField(label).fill(text)
  }

  async selectCollection(collectionTitle: string) {
    await this.page
      .getByRole("group")
      .filter({ hasText: "The collection to display pages from" })
      .getByRole("combobox")
      .click()
    await this.page.getByRole("option", { name: collectionTitle }).click()
  }

  async saveComplexBlock() {
    await this.page.getByRole("button", { name: "Save changes" }).click()
    await expect(this.page.getByText(/Changes saved/)).toBeVisible()
  }

  async expectSaveBlockButtonDisabled() {
    await expect(
      this.page.getByRole("button", { name: "Save changes" }),
    ).toBeDisabled()
  }

  async expectSaveBlockButtonEnabled() {
    await expect(
      this.page.getByRole("button", { name: "Save changes" }),
    ).toBeEnabled()
  }

  async expectFieldErrorText(text: string | RegExp) {
    await expect(this.page.getByText(text)).toBeVisible()
  }

  #blockDragHandle(previewLabel: string) {
    return this.page
      .getByRole("button", { name: new RegExp(previewLabel, "i") })
      .getByRole("button")
  }

  async reorderBlockDown(previewLabel: string) {
    const handle = this.#blockDragHandle(previewLabel)
    await expect(handle).toBeVisible()
    await handle.focus()
    await this.page.keyboard.press("Space")
    await this.page.keyboard.press("ArrowDown")
    await this.page.keyboard.press("Space")
  }

  async reorderBlockDownAndWaitForPersist(previewLabel: string) {
    const reorderSaved = this.page.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        response.url().includes("page.reorderBlock") &&
        response.ok(),
    )
    await this.reorderBlockDown(previewLabel)
    await reorderSaved
  }

  async reorderBlockUp(previewLabel: string) {
    const handle = this.#blockDragHandle(previewLabel)
    await expect(handle).toBeVisible()
    await handle.focus()
    await this.page.keyboard.press("Space")
    await this.page.keyboard.press("ArrowUp")
    await this.page.keyboard.press("Space")
  }

  async expectBlockOrder(previewLabels: string[]) {
    const blocks = this.page.getByRole("button", {
      name: new RegExp(previewLabels.join("|"), "i"),
    })
    await expect(blocks).toHaveCount(previewLabels.length)
    for (const [index, label] of previewLabels.entries()) {
      await expect(blocks.nth(index)).toHaveAccessibleName(
        new RegExp(label, "i"),
      )
    }
  }

  async openDeleteBlockModal() {
    await this.page.getByRole("button", { name: "Delete block" }).click()
  }

  async confirmDeleteBlock() {
    await this.page.getByRole("button", { name: "Yes, delete" }).click()
  }

  async cancelDeleteBlock() {
    await this.page.getByRole("button", { name: "Go back to editing" }).click()
    await this.clickDrawerBack()
  }

  async expectBlockAbsent(previewLabel: string) {
    await expect(
      this.page.getByRole("button", { name: new RegExp(previewLabel, "i") }),
    ).toHaveCount(0)
  }

  async clickDrawerBack() {
    await this.page
      .getByRole("button", { name: "Return to previous step" })
      .click()
  }

  async expectDiscardChangesModalVisible() {
    await expect(
      this.page.getByText("Are you sure you want to discard your changes?"),
    ).toBeVisible()
  }

  async expectDiscardChangesModalHidden() {
    await expect(
      this.page.getByText("Are you sure you want to discard your changes?"),
    ).not.toBeVisible()
  }

  async clickStayEditing() {
    await this.page.getByRole("button", { name: "Go back to editing" }).click()
  }

  async clickConfirmDiscard() {
    await this.page
      .getByRole("button", { name: "Yes, discard changes" })
      .click()
  }

  async expectAtBlockListRoot() {
    await expect(
      this.page.getByRole("button", { name: "Add block" }),
    ).toBeVisible()
  }

  async openMetaSettings() {
    await this.page
      .getByRole("button", {
        name: /^(Content page header|Article page header|Page header|Header|Database page header)\b/,
      })
      .click({ force: true })
  }

  async saveMetaSettings() {
    await this.page.getByRole("button", { name: "Save changes" }).click()
    await expect(this.page.getByText(/Changes saved/)).toBeVisible()
  }

  async expectSaveMetaSettingsDisabled() {
    await expect(
      this.page.getByRole("button", { name: "Save changes" }),
    ).toBeDisabled()
  }

  async expectSaveMetaSettingsEnabled() {
    await expect(
      this.page.getByRole("button", { name: "Save changes" }),
    ).toBeEnabled()
  }

  async expectFormFieldValue(label: string, value: string) {
    await expect(this.#jsonFormsField(label)).toHaveValue(value)
  }

  async fillButtonDestination(
    url: string,
    options?: { sectionHeading?: string },
  ) {
    const trigger = options?.sectionHeading
      ? this.page
          .getByRole("heading", {
            name: options.sectionHeading,
            exact: true,
          })
          .locator(
            "xpath=ancestor::div[.//button[contains(., 'Link something')]][1]",
          )
          .getByRole("button", { name: "Link something..." })
      : this.page.getByRole("button", { name: "Link something..." })
    await trigger.click()
    const dialog = this.page.getByRole("dialog")
    await dialog.getByText("External", { exact: true }).click()
    await dialog.getByPlaceholder("www.isomer.gov.sg").fill(url)
    await dialog.getByRole("button", { name: "Add link" }).click()
  }

  async expectButtonDestinationHref(href: string) {
    await expect(this.page.getByText(href, { exact: true })).toBeVisible()
  }

  async fillArticleDate(date: string) {
    const input = this.page.getByPlaceholder("DD/MM/YYYY")
    await input.fill(date)
    await input.blur()
  }

  async expectArticleDate(date: string) {
    await expect(this.page.getByPlaceholder("DD/MM/YYYY")).toHaveValue(date)
  }

  async enableThumbnail() {
    const toggle = this.page.getByLabel("Set a thumbnail image")
    if (!(await toggle.isChecked())) {
      await toggle.click({ force: true })
    }
  }

  async uploadThumbnail(
    file: string | { name: string; mimeType: string; buffer: Buffer },
    alt: string,
  ) {
    await this.enableThumbnail()
    await this.uploadImage(file)
    const filename =
      typeof file === "string" ? (file.split("/").pop() ?? "") : file.name
    await expect(this.imageFilenameText(filename)).toBeVisible()
    await this.fillFormFieldByLabel("Alternate text", alt)
  }

  async openSeoSettings() {
    await this.page.getByRole("link", { name: "Meta Settings" }).click()
    await this.page.waitForURL(/\/pages\/\d+\/settings$/)
  }

  async openHeroEditor() {
    await this.page
      .getByRole("button", { name: /^Hero banner\b/ })
      .click({ force: true })
    await expect(this.page.getByText("Edit Hero banner")).toBeVisible()
  }

  async selectHeroVariant(name: string) {
    await this.page.getByText("Click to explore different styles").click()
    const styleDrawer = this.page.getByRole("dialog", {
      name: "Choose a hero banner style",
    })
    await styleDrawer.getByRole("radio", { name }).click({ force: true })
    await styleDrawer.getByRole("button", { name: "Save", exact: true }).click()
    await expect(styleDrawer).toBeHidden()
  }

  async openDatabaseEditor() {
    await this.openBlockEditor("Database")
    await this.expectDatabaseEditorOpen()
  }

  async openDgsDatasetModal() {
    const dgsRadio = this.page.getByRole("radio", { name: /DGS/i })
    if ((await dgsRadio.isVisible()) && !(await dgsRadio.isChecked())) {
      // Chakra radio's visual control intercepts pointer events on the
      // native input — same as `CollectionPO.chooseLayout`.
      await dgsRadio.click({ force: true })
    }
    await this.page.getByRole("button", { name: "Edit" }).click()
    await expect(
      this.page.getByRole("dialog").getByText("Link a dataset"),
    ).toBeVisible()
  }

  async fillDgsDatasetUrl(url: string) {
    const input = this.page.getByPlaceholder("Paste dataset URL here")
    await input.fill(url)
    await input.blur()
  }

  async expectValidCsvDataset() {
    await expect(this.page.getByText("Valid CSV dataset")).toBeVisible()
  }

  async saveDgsDatasetId() {
    const save = this.page.getByRole("button", { name: "Save Dataset ID" })
    await expect(save).toBeEnabled()
    await save.click()
    await expect(this.page.getByRole("dialog")).toBeHidden()
  }

  async expectDgsDatasetUrlContains(datasetId: string) {
    await expect(this.page.getByText(datasetId, { exact: false })).toBeVisible()
  }

  imageUploadInput() {
    return this.page.getByTestId("file-upload")
  }

  async uploadImage(
    file: string | { name: string; mimeType: string; buffer: Buffer },
  ) {
    const removeButton = this.removeUploadedImageButton()
    if (await removeButton.isVisible()) {
      await removeButton.click()
    }
    await this.imageUploadInput().setInputFiles(file)
  }

  async uploadImageAndSkipAdjustment(
    file: string | { name: string; mimeType: string; buffer: Buffer },
  ) {
    await this.uploadImage(file)
    const adjustmentModal = this.page.getByRole("dialog", {
      name: "Edit image",
    })
    await adjustmentModal.getByRole("button", { name: "Cancel" }).click()
    await expect(adjustmentModal).toBeHidden()
  }

  removeUploadedImageButton() {
    return this.page.getByRole("button", { name: "Remove file", exact: true })
  }

  imageFilenameText(filename: string) {
    return this.page.getByText(filename, { exact: true })
  }

  async addGalleryItem() {
    await this.page.getByRole("button", { name: "Add item" }).click()
  }

  async openGalleryItem(nameOrRegex: string | RegExp) {
    // Row labels render as visible text inside a nested `<button>`; matching on
    // `hasText` is more reliable than `getByRole('button', { name })` once the
    // label is a full upload path rather than a short "Item N" fallback.
    await this.page
      .locator("button")
      .filter({ hasText: nameOrRegex })
      .first()
      .click({ force: true })
  }

  async returnFromNestedItem(fieldLabel: string) {
    await this.page
      .getByRole("button", { name: `Return to ${fieldLabel}` })
      .click()
  }

  proseEditor() {
    return this.page.locator('[contenteditable="true"]')
  }

  async clearProseContent() {
    const editor = this.proseEditor()
    await editor.click()
    await editor.selectText()
    await this.page.keyboard.press("Backspace")
  }

  async typeProseLine(text: string) {
    await this.page.keyboard.type(text)
    await this.page.keyboard.press("Enter")
  }

  async typeProseLastLine(text: string) {
    await this.page.keyboard.type(text)
  }

  async fillNestedProseContent(text: string) {
    await this.proseEditor().click()
    await this.typeProseLastLine(text)
  }

  /** Selects a whole paragraph by its exact text — a triple-click selects
   * the entire block in a TipTap/ProseMirror contenteditable, regardless of
   * where the cursor currently is or the paragraph's position in the doc
   * (mirrors `notificationContentEditor().selectText()` in `site-settings.ts`,
   * which relies on the same fact that TipTap's `.focus()` command restores
   * the editor's own last selection rather than the DOM selection). */
  async #selectProseLine(text: string) {
    await this.proseEditor()
      .getByText(text, { exact: true })
      .click({ clickCount: 3 })
  }

  async applyHeading(text: string, level: 2 | 3 | 4 | 5) {
    const HEADING_MENU_ITEM: Record<2 | 3 | 4 | 5, string> = {
      2: "Section heading",
      3: "Large heading",
      4: "Medium heading",
      5: "Small heading",
    }
    await this.#selectProseLine(text)
    await this.page
      .getByRole("button", { name: /Text styles|Paragraph/ })
      .click()
    await this.page
      .getByRole("menuitem", { name: HEADING_MENU_ITEM[level] })
      .click()
  }

  async applyBold(text: string) {
    await this.#selectProseLine(text)
    await this.page.getByRole("button", { name: "Bold" }).click()
  }

  async applyItalic(text: string) {
    await this.#selectProseLine(text)
    await this.page.getByRole("button", { name: "Italicise" }).click()
  }

  async applyUnderline(text: string) {
    await this.#selectProseLine(text)
    await this.page.getByRole("button", { name: "Underline" }).click()
  }

  async applyInlineFormatting(text: string) {
    await this.#selectProseLine(text)
    await this.page.getByRole("button", { name: "Bold" }).click()
    await this.page.getByRole("button", { name: "Italicise" }).click()
    await this.page.getByRole("button", { name: "Underline" }).click()
  }

  async insertBulletedList(text: string) {
    await this.#selectProseLine(text)
    await this.page.getByRole("button", { name: "Lists" }).click()
    await this.page.getByRole("button", { name: "Bullet list" }).click()
  }

  async insertLink(text: string, urlWithoutProtocol: string) {
    await this.#selectProseLine(text)
    await this.page.getByRole("button", { name: "Link", exact: true }).click()
    const dialog = this.page.getByRole("dialog")
    await dialog.getByText("External", { exact: true }).click()
    await dialog.getByPlaceholder("www.isomer.gov.sg").fill(urlWithoutProtocol)
    await dialog.getByRole("button", { name: "Add link" }).click()
  }

  async expectEditorHeadingVisible(level: 2 | 3 | 4 | 5, text: string) {
    await expect(
      this.proseEditor().locator(`h${level}`, { hasText: text }),
    ).toBeVisible()
  }

  async expectEditorBoldVisible(text: string) {
    await expect(
      this.proseEditor().locator("strong", { hasText: text }),
    ).toBeVisible()
  }

  async expectEditorItalicVisible(text: string) {
    await expect(
      this.proseEditor().locator("em", { hasText: text }),
    ).toBeVisible()
  }

  async expectEditorUnderlineVisible(text: string) {
    await expect(
      this.proseEditor().locator("u", { hasText: text }),
    ).toBeVisible()
  }

  async expectEditorLinkVisible(text: string) {
    await expect(
      this.proseEditor().locator("a", { hasText: text }),
    ).toBeVisible()
  }

  async expectEditorBulletedListVisible(text: string) {
    await expect(
      this.proseEditor().locator("ul li", { hasText: text }),
    ).toBeVisible()
  }

  async expectPreviewHeading(level: 2 | 3 | 4 | 5, name: string) {
    await expect(
      this.previewFrame().getByRole("heading", { level, name }),
    ).toBeVisible()
  }

  async expectPreviewBoldVisible(text: string) {
    await expect(
      this.previewFrame().locator("b, strong", { hasText: text }),
    ).toBeVisible()
  }

  async expectPreviewItalicVisible(text: string) {
    await expect(
      this.previewFrame().locator("i, em", { hasText: text }),
    ).toBeVisible()
  }

  async expectPreviewUnderlineVisible(text: string) {
    await expect(
      this.previewFrame().locator("u", { hasText: text }),
    ).toBeVisible()
  }

  async expectPreviewLink(name: string, href: string) {
    const link = this.previewFrame().getByRole("link", { name })
    await expect(link).toBeVisible()
    await expect(link).toHaveAttribute("href", href)
  }

  async expectPreviewBulletedList(itemText: string) {
    await expect(
      this.previewFrame()
        .getByRole("list")
        .getByRole("listitem")
        .filter({ hasText: itemText }),
    ).toBeVisible()
  }

  async expectMetaSettingsFieldVisible(label: string) {
    await expect(this.#jsonFormsField(label)).toBeVisible()
  }

  async expectDatabaseEditorOpen() {
    await expect(this.page.getByText("Edit database")).toBeVisible()
  }

  async expectReorderSiderailVisible() {
    await expect(
      this.page.getByRole("button", {
        name: "Reorder siderail for this folder",
      }),
    ).toBeVisible()
  }

  /** getErrorMessage.ts's copy differs by rejection reason (oversized vs.
   * unsupported extension) — match on the shared substrings rather than one
   * exact string. */
  async expectFileUploadRejectionVisible() {
    await expect(
      this.page
        .locator("p")
        .filter({ hasText: /is not allowed|exceeds the size limit/ }),
    ).toBeVisible()
  }

  async openLinkFileAttachment() {
    await this.page.getByRole("button", { name: "Link", exact: true }).click()
    const dialog = this.page.getByRole("dialog", { name: "Add link" })
    await dialog.getByText("File", { exact: true }).click()
  }

  riskyFileWarningModal() {
    return this.page.getByRole("dialog", { name: /Before you upload/i })
  }

  async expectRiskyFileWarningVisible() {
    await expect(this.riskyFileWarningModal()).toBeVisible()
  }

  async expectRiskyFileWarningHidden() {
    await expect(this.riskyFileWarningModal()).not.toBeVisible()
  }

  async cancelRiskyFileWarning() {
    await this.riskyFileWarningModal()
      .getByRole("button", { name: "Close" })
      .click()
  }

  async confirmRiskyFileWarning() {
    await this.riskyFileWarningModal()
      .getByText("I've read and accept the risks.", { exact: true })
      .click()
    await this.riskyFileWarningModal()
      .getByRole("button", { name: "Upload file" })
      .click()
  }

  async clickPreviewIndexPageConversion() {
    await this.page
      .getByRole("button", {
        name: "Preview what this looks like",
        exact: true,
      })
      .click()
  }

  async expectPreviewIndexPageConversionButtonVisible() {
    await expect(
      this.page.getByRole("button", {
        name: "Preview what this looks like",
        exact: true,
      }),
    ).toBeVisible()
  }

  async clickAcceptIndexPageConversion() {
    await this.page
      .getByRole("button", { name: "Accept this change", exact: true })
      .click()
  }

  async expectAcceptIndexPageConversionButtonVisible() {
    await expect(
      this.page.getByRole("button", {
        name: "Accept this change",
        exact: true,
      }),
    ).toBeVisible()
  }

  async clickKeepOldIndexPageVersion() {
    await this.page
      .getByRole("button", { name: "Keep old version", exact: true })
      .click()
  }

  async expectKeepOldIndexPageVersionButtonVisible() {
    await expect(
      this.page.getByRole("button", { name: "Keep old version", exact: true }),
    ).toBeVisible()
  }

  confirmConvertIndexPageModal() {
    return this.page.getByRole("dialog", {
      name: "Are you sure you want to accept these changes?",
    })
  }

  async expectConfirmConvertIndexPageModalVisible() {
    await expect(this.confirmConvertIndexPageModal()).toBeVisible()
  }

  async expectConfirmConvertIndexPageModalHidden() {
    await expect(this.confirmConvertIndexPageModal()).not.toBeVisible()
  }

  async cancelConvertIndexPageModal() {
    await this.confirmConvertIndexPageModal()
      .getByRole("button", { name: "No, cancel" })
      .click()
  }

  async acceptConvertIndexPageModal() {
    await this.confirmConvertIndexPageModal()
      .getByRole("button", { name: "Accept changes" })
      .click()
    await expect(this.page.getByText(/Changes saved/)).toBeVisible()
  }

  async pressRawJsonEditorCombo() {
    await this.page.locator("body").click({ position: { x: 0, y: 0 } })
    for (const key of RAW_JSON_EDITOR_COMBO) {
      await this.page.keyboard.press(key, { delay: 50 })
    }
  }

  rawJsonEditorHeading() {
    return this.page.getByRole("heading", { name: "Raw JSON Editor Mode" })
  }

  async expectRawJsonEditorVisible() {
    await expect(this.rawJsonEditorHeading()).toBeVisible()
  }

  async expectRawJsonEditorHidden() {
    await expect(this.rawJsonEditorHeading()).not.toBeVisible()
  }

  rawJsonEditorTextarea() {
    return this.page.getByLabel("Raw JSON editor content")
  }

  async getRawJsonEditorValue() {
    return this.rawJsonEditorTextarea().inputValue()
  }

  async fillRawJsonEditor(content: string) {
    await this.rawJsonEditorTextarea().fill(content)
  }

  async expectRawJsonEditorSaveDisabled() {
    await expect(
      this.page.getByRole("button", { name: "Save changes" }),
    ).toBeDisabled()
  }

  async expectRawJsonEditorSaveEnabled() {
    await expect(
      this.page.getByRole("button", { name: "Save changes" }),
    ).toBeEnabled()
  }

  async saveRawJsonEditorChanges() {
    await this.page.getByRole("button", { name: "Save changes" }).click()
    await expect(this.page.getByText(/Changes saved/)).toBeVisible()
  }
}
