import { expect, type Locator, type Page } from "@playwright/test"
import { setCheckedByKeyboard } from "~e2e/helpers/locators.po"
import { waitForToastWithText } from "~e2e/helpers/toast.po"

export type SettingsSection =
  | "agency"
  | "colours"
  | "footer"
  | "integrations"
  | "logo"
  | "navbar"
  | "notification"
  | "redirects"

const LINK_SAVE_ATTEMPT_TIMEOUT_MS = 2000
const LINK_SAVE_TIMEOUT_MS = 20_000

export class SitePO {
  constructor(private readonly page: Page) {}

  async gotoSettingsSection(siteId: number, section: SettingsSection) {
    await this.page.goto(`/sites/${siteId}/settings/${section}`)
    await this.page.waitForURL(new RegExp(`/settings/${section}$`))
  }

  async reloadSettingsSection(section: SettingsSection) {
    await this.page.reload()
    await this.page.waitForURL(new RegExp(`/settings/${section}$`))
  }

  async openSettingsSection(section: SettingsSection) {
    // Settings landing redirects to /agency. To reach other sections we
    // navigate via the settings side-nav (label === section name, title-cased).
    // Labels sourced from apps/studio/src/features/settings/SettingsSidenav/SettingsSidenav.tsx
    const label = SETTINGS_SECTION_LABELS[section]
    await this.page.getByRole("link", { name: label }).click()

    const urlPattern = new RegExp(`/settings/${section}$`)
    const confirmLeaveButton = this.page.getByRole("button", {
      name: "Yes, leave this page",
    })
    // A settings page can be considered "dirty" (form state briefly out of
    // sync with the server) right after mount, which triggers the same
    // "leave without saving?" confirmation a real user would see. Confirm it
    // if it shows up instead of hanging on a route change that never fires.
    const dismissIfShown = confirmLeaveButton
      .waitFor({ state: "visible" })
      .then(() => confirmLeaveButton.click())
      .catch(() => undefined)

    await Promise.race([this.page.waitForURL(urlPattern), dismissIfShown])
    await this.page.waitForURL(urlPattern)
  }

  /** UnsavedSettingModal.tsx — shown when navigating away with unsaved settings changes. */
  unsavedChangesModalHeading() {
    return this.page.getByText("Leave this page without saving your settings?")
  }

  /** Stay on the current page, keeping unsaved edits intact. */
  goBackToEditingButton() {
    return this.page.getByRole("button", { name: "Go back to editing" })
  }

  /** Discard unsaved edits and navigate away. */
  yesLeaveThisPageButton() {
    return this.page.getByRole("button", { name: "Yes, leave this page" })
  }

  /**
   * The SettingsHeader-rendered Publish button. Settings forms use "Publish"
   * (see src/features/settings/SettingsHeader.tsx). Non-settings surfaces
   * (page editor, resource modals) use different verbs — add a separate
   * helper for those rather than overloading this one.
   */
  publishButton() {
    // exact: true avoids matching unrelated buttons whose accessible name
    // merely contains "Publish" as a substring, e.g. a navbar item's
    // "Navbar item Fix errors before publishing" error button.
    return this.page.getByRole("button", { name: "Publish", exact: true })
  }

  settingsSectionHeading(section: SettingsSection) {
    return this.page.getByRole("heading", {
      name: SETTINGS_SECTION_PAGE_HEADINGS[section],
      exact: true,
    })
  }

  async expectSettingsSectionLoaded(section: SettingsSection) {
    await expect(this.settingsSectionHeading(section)).toBeVisible()
  }

  siteNameField() {
    return this.page.getByLabel("Site name")
  }

  agencyOwnerField() {
    return this.page.getByLabel("Website is owned by")
  }

  mainBrandColourField() {
    // getByLabel would also match the swatch's "Main brand colour preview".
    return this.page.getByRole("textbox", { name: "Main brand colour" })
  }

  /**
   * The round colour swatch next to the main brand colour input
   * (JsonFormsColourPickerControl.tsx), named "<field label> preview" —
   * updates live as the hex input changes, before Publish.
   */
  mainBrandColourSwatch() {
    return this.page.getByRole("img", { name: "Main brand colour preview" })
  }

  gtmIdField() {
    return this.page.getByLabel("Google Tag Manager (GTM) ID")
  }

  notificationBannerToggle() {
    // Chakra v2's Switch exposes an implicit ARIA `checkbox` role, not `switch`.
    return this.page.getByRole("checkbox", { name: "Display a banner" })
  }

  notificationTitleField() {
    return this.page.getByLabel("Notification title")
  }

  /** Type radio on the notification settings form ("Custom notification" | "Anti-scam disclaimer"). */
  notificationTypeOption(name: "Custom notification" | "Anti-scam disclaimer") {
    return this.page.getByRole("radio", { name })
  }

  async selectNotificationType(
    name: "Custom notification" | "Anti-scam disclaimer",
  ) {
    await setCheckedByKeyboard(this.notificationTypeOption(name))
  }

  /** Tiptap simple-prose content editor toolbar buttons on the notification settings page. */
  notificationContentToolbarButton(
    name: "Bold" | "Italicise" | "Underline" | "Link",
  ) {
    return this.page.getByRole("button", { name })
  }

  /** Tiptap simple-prose content editor on the notification settings page (a plain contenteditable div, not a labelled form control). */
  notificationContentEditor() {
    return this.page.getByRole("textbox", { name: "Rich text editor" })
  }

  /** AskGov widget toggle (JsonFormsWidgetIntegrationControl) on the integrations settings page. */
  askgovToggle() {
    return this.page.getByRole("checkbox", {
      name: "Enable your AskGov widget on this website",
    })
  }

  vicaToggle() {
    return this.page.getByRole("checkbox", {
      name: "Enable your VICA widget on this website",
    })
  }

  askgovIdField() {
    return this.page.getByLabel("AskGov ID")
  }

  vicaIdField() {
    return this.page.getByLabel("VICA ID")
  }

  /** Logo upload section container on the logos and favicon settings page. */
  logoUploadGroup() {
    return this.page.getByRole("group").filter({ hasText: /^Logo/ })
  }

  /**
   * Logo file input on the logos and favicon settings page. Visually hidden
   * by design (Attachment renders a styled dropzone over it) — usable with
   * setInputFiles(), but never assert toBeVisible() on it directly. Use
   * logoUploadGroup() for visibility checks instead.
   */
  logoUploadInput() {
    return this.logoUploadGroup().getByTestId("file-upload")
  }

  logoFilenameText(filename: string) {
    return this.page.getByText(filename)
  }

  /** Favicon upload section container on the logos and favicon settings page. */
  faviconUploadGroup() {
    return this.page.getByRole("group").filter({ hasText: /^Favicon/ })
  }

  faviconUploadInput() {
    return this.faviconUploadGroup().getByTestId("file-upload")
  }

  /**
   * The trash IconButton (aria-label "Remove file") shown once a logo or
   * favicon has been uploaded (AttachmentData.tsx) — clearing it restores the
   * empty dropzone so a new file can be uploaded in its place.
   */
  removeUploadedFileButton(group: Locator) {
    // exact, because the "Replace image" row's name also contains "Remove file"
    return group.getByRole("button", { name: "Remove file", exact: true })
  }

  /**
   * "Remove file" button for a BaseLinkControl field (e.g. "Contact us page").
   * The aria-label is reused by every link field, so scope to the field's
   * FormControl group, which is named by its label.
   */
  removeLinkButtonByLabel(label: string) {
    return this.page
      .getByRole("group", { name: label, exact: true })
      .getByRole("button", { name: "Remove file" })
  }

  /**
   * File upload rejection, scoped to the given upload group. AttachmentError
   * announces "Invalid file: <reason>"; the rejection toast does not.
   */
  fileUploadErrorText(group: Locator) {
    return group.getByText(
      /^Invalid file: .*(is not allowed|exceeds the size limit)/,
    )
  }

  footerLinkButton(name: string) {
    return this.page.getByRole("button", { name })
  }

  /** "Add a link" button for a footer column, whose list is named by its heading. */
  addFooterLinkButtonForColumn(
    columnHeading: "Footer column 1" | "Footer column 2",
  ) {
    return this.page
      .getByRole("group", { name: columnHeading, exact: true })
      .getByRole("button", { name: "Add a link" })
  }

  linkLabelField() {
    return this.page.getByLabel("Link label")
  }

  backToFooterButton() {
    return this.page.getByRole("button", { name: "Back to footer" })
  }

  /** "Add a link" button under the "Social media links" section. */
  addSocialMediaLinkButton() {
    return this.page
      .getByRole("group", { name: "Social media links", exact: true })
      .getByRole("button", { name: "Add a link" })
  }

  socialMediaTypeSelect() {
    return this.page.getByLabel("Social media")
  }

  /**
   * exact: false, since the FormLabel wraps both the field label ("Link")
   * and its description ("Make sure you are linking an official account")
   * as one accessible name.
   */
  socialMediaLinkField() {
    return this.page.getByLabel("Link")
  }

  /** Deleted-link/error-scoped delete confirmation used by footer link, social-media link modals ("Delete {label}?" / "Delete {Label} link?"). */
  confirmDeleteButtonNamed(name: RegExp | string) {
    return this.page.getByRole("button", { name })
  }

  navbarItemText(name: string) {
    return this.page.getByText(name, { exact: true })
  }

  /**
   * "Link something..." button (BaseLinkControl) shown for any unset "link"
   * format field — navbar items/CTA/utility links, footer links, contact us/
   * feedback/privacy/terms. Opens the shared LinkEditorModal.
   */
  linkSomethingButton() {
    return this.page.getByRole("button", { name: "Link something..." })
  }

  /**
   * Visible type card in LinkEditorModal ("Page" | "External" | "File" | "Email").
   * Chakra `useRadio` renders a visually-hidden nameless `<input type="radio">`;
   * the label text is a sibling paragraph, so `getByRole("radio", { name })`
   * never matches. Click the dialog-scoped text instead.
   */
  linkTypeOption(type: "Page" | "External" | "File" | "Email") {
    return this.page.getByRole("dialog").getByText(type, { exact: true })
  }

  externalLinkUrlInput() {
    return this.page.getByPlaceholder("www.isomer.gov.sg")
  }

  /** "Add link" (new) / "Save link" (editing) submit button in LinkEditorModal. */
  saveLinkButton() {
    return this.page.getByRole("button", { name: /^(Add|Save) link$/ })
  }

  /** Set an unset "link" field (BaseLinkControl) to an external https:// URL. */
  async setLinkDestinationExternal(urlWithoutProtocol: string) {
    // Retry: a save that lands while the form re-renders (e.g. right after a
    // section toggle) can be dropped, leaving the field on "Link something...".
    await expect(async () => {
      if (await this.linkSomethingButton().isVisible()) {
        await this.linkSomethingButton().click()
        await this.linkTypeOption("External").click()
        await this.externalLinkUrlInput().fill(urlWithoutProtocol)
        await expect(this.externalLinkUrlInput()).toHaveValue(
          urlWithoutProtocol,
        )
        await this.saveLinkButton().click()
        await expect(this.saveLinkButton()).toBeHidden()
      }
      await expect(this.page.getByText(urlWithoutProtocol)).toBeVisible({
        timeout: LINK_SAVE_ATTEMPT_TIMEOUT_MS,
      })
    }).toPass({ timeout: LINK_SAVE_TIMEOUT_MS })
  }

  /** Set an unset "link" field (BaseLinkControl) to an internal page, picked from the resource tree by its title. */
  async setLinkDestinationInternalPage(pageTitle: string) {
    await this.linkSomethingButton().click()
    await this.page
      .getByRole("dialog")
      .getByRole("button", { name: pageTitle })
      .click()
    await this.saveLinkButton().click()
  }

  /** "Add a link" button on the Menu Links tab (JsonFormsNavbarControl) — same text whether the list is empty (outline variant) or not (clear variant). */
  addNavbarLinkButton() {
    return this.page.getByRole("button", { name: "Add a link" })
  }

  /** "Delete this link" button inside the navbar/footer item edit panel. */
  deleteThisLinkButton() {
    return this.page.getByRole("button", { name: "Delete this link" })
  }

  /**
   * Confirm-delete button in DeleteGroupModal/DeleteSubItemModal/DeleteLinkModal.
   * Text is "Delete link" (leaf item) or "Delete links" (group with sub-items)
   * — unqualified match (no exact) intentionally matches both.
   */
  confirmDeleteLinkButton() {
    return this.page.getByRole("button", { name: "Delete link" })
  }

  noDontDeleteButton() {
    return this.page.getByRole("button", { name: "No, don't delete" })
  }

  backToNavigationBarButton() {
    return this.page.getByRole("button", { name: "Back to navigation bar" })
  }

  navbarLinksCountText() {
    return this.page.getByText(/\d+\/8 first-level links added/)
  }

  /** Warning Infobox when more than 8 first-level navbar links exist (JsonFormsNavbarControl). */
  navbarFirstLevelOverLimitWarning() {
    return this.page.getByText(
      "You can only have up to 8 first-level links. Move the extra links under an existing first-level link, or remove them, before publishing.",
    )
  }

  navbarCustomiseTab() {
    return this.page.getByRole("tab", { name: "Customise" })
  }

  ctaToggle() {
    return this.page.getByRole("checkbox", { name: "Primary Call-to-Action" })
  }

  utilityLinksToggle() {
    return this.page.getByRole("checkbox", { name: "Utility links" })
  }

  ctaButtonTextField() {
    return this.page.getByLabel("Button text")
  }

  ctaPinOnMobileToggle() {
    return this.page.getByLabel("Pin Call-to-Action on mobile")
  }

  /** Turn on a section Switch, e.g. `ctaToggle()`. */
  async switchOn(toggle: Locator) {
    await setCheckedByKeyboard(toggle)
  }

  addUtilityItemButton() {
    return this.page.getByRole("button", { name: "Add item" })
  }

  /**
   * Placeholder row label in JsonFormsArrayControl (DraggableTagButton.Label)
   * before the nested drawer has a name. Click to open ComplexEditorNestedDrawer.
   */
  utilityItemRow(index: number) {
    return this.page.getByText(`Item ${index}`, { exact: true })
  }

  /**
   * Nested-drawer back control. `aria-label` is `Return to ${label}` where
   * `label` is the array field's JSON Forms label (see ComplexEditorNestedDrawer).
   */
  nestedDrawerBackButton() {
    return this.page.getByRole("button", { name: /^Return to/ })
  }

  /**
   * The chevron toggle (Chakra AccordionButton) that expands a top-level
   * navbar item's sub-items list. Scoped via the item's `data-id`
   * (`items.<index>`, see JsonFormsNavbarControl/utils.ts getNavbarItemPath)
   * rather than accessible name, since the button has no text/aria-label.
   */
  navbarExpandItemButton(itemDataId: string) {
    const match = /^items\.(\d+)$/.exec(itemDataId)
    const itemNumber = match ? Number(match[1]) + 1 : 1
    return this.page.locator(`[data-id="${itemDataId}"]`).getByRole("button", {
      name: `Expand navbar item ${itemNumber} nested links`,
    })
  }

  utilityItemNameField() {
    return this.page.getByLabel("Name of the utility link")
  }

  redirectSourceField() {
    return this.page.getByPlaceholder("redirect-from")
  }

  redirectDestinationField() {
    return this.page.getByPlaceholder("/path-to-page or https://www.google.com")
  }

  redirectPathText(path: string) {
    return this.page.getByText(path, { exact: true })
  }

  deleteRedirectButton(source: string) {
    return this.page.getByRole("button", {
      name: `Delete redirect for /${source}`,
    })
  }

  bulkUploadRedirectsButton() {
    return this.page.getByRole("button", { name: /bulk upload with a \.csv/i })
  }

  bulkUploadRedirectsDialogTitle() {
    return this.page.getByText("Bulk upload redirects")
  }

  bulkUploadDialogFileInput() {
    return this.page.getByRole("dialog").getByTestId("redirects-csv")
  }

  async fillSiteName(name: string) {
    await this.siteNameField().fill(name)
  }

  async setMainBrandColour(hex: string) {
    const field = this.mainBrandColourField()
    await field.clear()
    await field.fill(hex)
  }

  async fillGtmId(id: string) {
    await this.gtmIdField().fill(id)
  }

  async enableNotificationBanner() {
    await setCheckedByKeyboard(this.notificationBannerToggle())
  }

  async disableNotificationBanner() {
    await setCheckedByKeyboard(this.notificationBannerToggle(), false)
  }

  navbarMenuItemLabelField() {
    return this.page.getByLabel("Menu item label")
  }

  async fillNavbarMenuItemLabel(label: string) {
    await this.navbarMenuItemLabelField().fill(label)
  }

  navbarMenuItemLabelEmptyError() {
    return this.page.getByText("Menu item label cannot be empty")
  }

  siteNameEmptyValidationError() {
    return this.page.getByText(
      "Site name cannot be empty or contain only spaces",
    )
  }

  gtmIdValidationError() {
    return this.page.getByText(
      "Google Tag Manager (GTM) ID is not in the correct format",
    )
  }

  invalidLinkFormatError() {
    return this.page.getByText("Link is not in the correct format")
  }

  contactAndFeedbackHeading() {
    return this.page.getByText("Contact and feedback form")
  }

  legalPagesHeading() {
    return this.page.getByText("Legal pages")
  }

  footerLinksCountText(count: string) {
    return this.page.getByText(`${count} links added`)
  }

  privacyStatementEmptyError() {
    return this.page.getByText("Privacy statement page cannot be empty")
  }

  siteUpdateFailureText() {
    return this.page.getByText("Failed to update site")
  }

  /** Click a settings side-nav link without waiting for navigation to finish. */
  async clickSettingsSidebarSection(section: SettingsSection) {
    const label = SETTINGS_SECTION_LABELS[section]
    await this.page.getByRole("link", { name: label }).click()
  }

  async waitForSettingsSection(section: SettingsSection) {
    await this.page.waitForURL(new RegExp(`/settings/${section}$`))
  }

  async addNavbarLink(label: string, externalUrl: string) {
    await this.addNavbarLinkButton().click()
    // Add both appends a default item and opens its editor (setSelectedPath).
    await this.fillNavbarMenuItemLabel(label)
    await this.setLinkDestinationExternal(externalUrl)
    await this.backToNavigationBarButton().click()
  }

  async deleteNavbarLink(label: string) {
    await this.navbarItemText(label).click()
    await this.deleteThisLinkButton().click()
    await this.confirmDeleteLinkButton().click()
  }

  async addFooterLinkToColumn(
    columnHeading: "Footer column 1" | "Footer column 2",
    label: string,
    externalUrl: string,
  ) {
    await this.addFooterLinkButtonForColumn(columnHeading).click()
    // Add opens the new item's editor immediately (setSelectedIndex).
    await this.linkLabelField().fill(label)
    await this.setLinkDestinationExternal(externalUrl)
    await this.backToFooterButton().click()
  }

  async configureAskgov(agencyId: string) {
    await setCheckedByKeyboard(this.askgovToggle())
    await this.askgovIdField().fill(agencyId)
    await this.clickPublish()
    await this.expectChangesPublishedToast()
  }

  async removeAskgov() {
    await setCheckedByKeyboard(this.askgovToggle(), false)
    await this.clickPublish()
    await this.expectChangesPublishedToast()
  }

  async configureVica(appId: string) {
    await setCheckedByKeyboard(this.vicaToggle())
    await this.vicaIdField().fill(appId)
    await this.clickPublish()
    await this.expectChangesPublishedToast()
  }

  async removeVica() {
    await setCheckedByKeyboard(this.vicaToggle(), false)
    await this.clickPublish()
    await this.expectChangesPublishedToast()
  }

  async fillNotificationTitle(title: string) {
    await this.notificationTitleField().fill(title)
  }

  async uploadLogo(
    file: string | { name: string; mimeType: string; buffer: Buffer },
  ) {
    await this.logoUploadInput().setInputFiles(file)
  }

  async uploadFavicon(
    file: string | { name: string; mimeType: string; buffer: Buffer },
  ) {
    await this.faviconUploadInput().setInputFiles(file)
  }

  async editFooterLinkLabel(linkButtonName: string, newLabel: string) {
    await this.footerLinkButton(linkButtonName).click()
    await this.page.getByLabel("Link label").fill(newLabel)
    // The edit panel overlays the header Publish button until dismissed.
    await this.page.getByRole("button", { name: "Back to footer" }).click()
  }

  async editNavbarItemLabel(itemName: string, newLabel: string) {
    await this.navbarItemText(itemName).click()
    await this.fillNavbarMenuItemLabel(newLabel)
    // The edit panel overlays the header Publish button until dismissed.
    await this.backToNavigationBarButton().click()
  }

  async addRedirect(source: string, destination: string) {
    await this.redirectSourceField().fill(source)
    await this.redirectDestinationField().fill(destination)
    await this.page.getByRole("button", { name: "Add" }).click()
  }

  async deleteRedirect(source: string) {
    await this.deleteRedirectButton(source).click()
    await this.page.getByRole("button", { name: "Delete redirect" }).click()
  }

  async cancelDeleteRedirect(source: string) {
    await this.deleteRedirectButton(source).click()
    await this.page.getByRole("button", { name: "No, keep redirect" }).click()
    // Wait for the confirmation dialog to fully close — otherwise its body
    // text (which repeats the redirect path) still matches locators scoped
    // to the whole page, causing strict-mode violations in callers.
    await this.page.getByLabel("Delete redirect?").waitFor({ state: "hidden" })
  }

  async bulkUploadRedirectsCsv(csvContent: string, expectedCount: number) {
    await this.bulkUploadRedirectsButton().click()
    await this.bulkUploadRedirectsDialogTitle().waitFor({ state: "visible" })

    await this.bulkUploadDialogFileInput().setInputFiles({
      name: "redirects.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(csvContent),
    })

    await this.page.getByRole("button", { name: "Process redirects" }).click()
    await this.page
      .getByText(`All ${expectedCount} redirects are good to go.`)
      .waitFor({ state: "visible" })

    await this.page
      .getByRole("button", { name: `Publish ${expectedCount} redirects` })
      .click()
    await this.page
      .getByText(`${expectedCount} redirects published`)
      .waitFor({ state: "visible" })
  }

  async expectLogoFilenameVisible(filename: string) {
    await this.logoFilenameText(filename).waitFor({ state: "visible" })
  }

  async expectNotificationTitleFieldVisible() {
    await this.notificationTitleField().waitFor({ state: "visible" })
  }

  async expectNotificationTitleFieldHidden() {
    await this.notificationTitleField().waitFor({ state: "hidden" })
  }

  /** Click the settings Publish button. */
  async clickPublish() {
    await this.publishButton().click()
  }

  /**
   * The toast that appears after a successful Publish on a settings page.
   * The text "Changes published" is settings-specific; do not reuse for
   * other success paths without verifying their toast copy.
   */
  async expectChangesPublishedToast() {
    await waitForToastWithText(this.page, "Changes published")
  }
}

// Labels come from SIDENAV_ITEMS in:
// apps/studio/src/features/settings/SettingsSidenav/SettingsSidenav.tsx
const SETTINGS_SECTION_LABELS: Record<SettingsSection, string> = {
  agency: "Name and agency",
  colours: "Colours",
  footer: "Footer",
  integrations: "Integrations",
  logo: "Logos and favicon", // spec said "Logo" — actual label is "Logos and favicon"
  navbar: "Navigation bar", // spec said "Navbar" — actual label is "Navigation bar"
  notification: "Notification banner", // spec said "Notification" — actual label is "Notification banner"
  redirects: "Redirects",
}

/** Page title rendered as a heading on each settings surface (h1 or h2). */
const SETTINGS_SECTION_PAGE_HEADINGS: Record<SettingsSection, string> = {
  agency: "Name and agency",
  colours: "Colours",
  footer: "Footer",
  integrations: "Integrations",
  logo: "Logo and favicon", // sidenav label differs — see SettingsHeader title in logo.tsx
  navbar: "Navigation bar",
  notification: "Notification banner",
  redirects: "Redirects",
}

/** Settings sections that render a Publish CTA (redirects publish inline instead). */
export const PUBLISH_GATED_SETTINGS_SECTIONS = [
  "agency",
  "colours",
  "footer",
  "integrations",
  "logo",
  "navbar",
  "notification",
] as const satisfies readonly SettingsSection[]

export const ALL_SETTINGS_SECTIONS = [
  ...PUBLISH_GATED_SETTINGS_SECTIONS,
  "redirects",
] as const satisfies readonly SettingsSection[]
