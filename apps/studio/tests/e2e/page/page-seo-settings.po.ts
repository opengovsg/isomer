import { expect, type Page } from "@playwright/test"
import { toastWithText } from "~e2e/helpers/toast.po"

export class PageSeoSettingsPO {
  constructor(private readonly page: Page) {}

  async expectLoaded() {
    await expect(
      this.page.getByRole("heading", { name: "Meta settings" }),
    ).toBeVisible()
  }

  async fillMetaDescription(text: string) {
    await this.page
      .getByPlaceholder("Meta description", { exact: true })
      .fill(text)
  }

  async expectMetaDescription(text: string) {
    await expect(
      this.page.getByPlaceholder("Meta description", { exact: true }),
    ).toHaveValue(text)
  }

  async uploadMetaImage(
    file: string | { name: string; mimeType: string; buffer: Buffer },
  ) {
    const removeButton = this.page.getByRole("button", { name: "Remove file" })
    if (await removeButton.isVisible()) {
      await removeButton.click()
    }
    await this.page.getByTestId("file-upload").setInputFiles(file)
  }

  async expectMetaImageFilename(filename: string) {
    // ODS Attachment also renders "File attached: <filename>…" — exact
    // match avoids the strict-mode collision with that prefix text.
    await expect(this.page.getByText(filename, { exact: true })).toBeVisible()
  }

  noIndexSwitch() {
    return this.page.getByLabel(
      "Prevent search engines from indexing this page?",
    )
  }

  async setNoIndex(checked: boolean) {
    const toggle = this.noIndexSwitch()
    if ((await toggle.isChecked()) !== checked) {
      // Chakra switch label intercepts pointer events on the checkbox input.
      await toggle.click({ force: true })
    }
  }

  async expectNoIndex(checked: boolean) {
    if (checked) {
      await expect(this.noIndexSwitch()).toBeChecked()
    } else {
      await expect(this.noIndexSwitch()).not.toBeChecked()
    }
  }

  async saveByBlur() {
    await this.page.getByRole("heading", { name: "Meta settings" }).click()
    await expect(toastWithText(this.page, "Saved page metadata")).toBeVisible()
  }
}
