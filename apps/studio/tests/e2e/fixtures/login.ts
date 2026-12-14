import type { UUID } from "crypto"
import { expect, type Locator, type Page } from "@playwright/test"
import { env } from "~/env.mjs"
import { overwriteToken } from "~e2e/utils"

export class LoginPage {
  readonly page: Page
  readonly emailInput: Locator
  readonly otpButton: Locator
  readonly tokenInput: Locator
  readonly singpassButton: Locator
  readonly singpassLoginButton: Locator
  readonly secondaryLoginButton: Locator
  readonly uuidInput: Locator

  constructor(page: Page) {
    this.page = page
    this.emailInput = page.getByRole("textbox", { name: "email" })
    this.otpButton = page.getByRole("button", {
      name: "send one-time password",
    })
    this.tokenInput = page.getByRole("textbox")
    this.singpassButton = page.getByLabel("Authenticate with Singpass")
    this.singpassLoginButton = page.getByRole("button", { name: "Login" })
    this.secondaryLoginButton = page.locator("#sectionA").getByText("Login")
    this.uuidInput = page.getByRole("textbox", { name: "uuid" })
  }

  async fillEmail(email: string) {
    await this.emailInput.fill(email)
    await this.otpButton.click()
  }

  async fillToken(email: string) {
    const token = await overwriteToken({
      factory: () => "123456",
      identifier: email,
    })
    await this.tokenInput.fill(token)
  }

  // Mockpass has two "Login" buttons. secondaryLoginButton is the profile
  // confirm step; getByRole("button", { name: "Login" }) matches both.
  private async clickMockpassSecondaryLogin() {
    await this.secondaryLoginButton.click()
  }

  async defaultMockpassLogin() {
    await this.singpassButton.click()
    await this.singpassLoginButton.click()
    await this.clickMockpassSecondaryLogin()
  }

  async mockpassLoginWith(uuid?: UUID) {
    // OTP success routes here. Match the linking path with an optional query
    // (`?error=true` is the failure redirect) and nothing after it, so a
    // later `/sign-in/singpass/callback` does not count. `commit` suits Next.js
    // client navigations better than default `load`.
    await this.page.waitForURL(/\/sign-in\/singpass(?:\?|$)/, {
      waitUntil: "commit",
    })
    await this.singpassButton.waitFor({ state: "visible" })
    await this.singpassButton.click()
    await this.singpassLoginButton.click()
    const filledUuid = uuid || crypto.randomUUID()
    await this.uuidInput.fill(filledUuid)
    await this.clickMockpassSecondaryLogin()
  }

  async gotoSignIn() {
    await this.page.goto("/sign-in")
  }

  async gotoNotFound() {
    return this.page.goto("/not-found")
  }

  /** Datadog RUM init config, or undefined when RUM never started. */
  async getDatadogRumConfig() {
    return this.page.evaluate(() =>
      (
        window as Window & {
          DD_RUM?: { getInitConfiguration: () => unknown }
        }
      ).DD_RUM?.getInitConfiguration(),
    )
  }

  studioTitle() {
    return this.page.getByText("Isomer Studio").first()
  }

  async expectStudioTitleVisible() {
    await expect(this.studioTitle()).toBeVisible()
  }

  signInButton() {
    return this.page.getByRole("button", { name: "Sign in" })
  }

  async expectOtpVisible() {
    await expect(this.page.getByText("Enter OTP")).toBeVisible()
  }

  continueToStudioLink() {
    return this.page.getByRole("link", {
      name: "Continue to Isomer Studio",
    })
  }

  async clickContinueToStudio() {
    await expect(this.continueToStudioLink()).toBeVisible()
    await this.continueToStudioLink().click()
  }

  welcomeModal() {
    return this.page.getByRole("dialog", { name: "Welcome to Studio" })
  }

  async expectWelcomeModalVisible() {
    await expect(this.welcomeModal()).toBeVisible()
  }

  async expectSitesHeadingVisible() {
    await expect(
      this.page.getByRole("heading", { name: "Your sites" }),
    ).toBeVisible()
  }

  async expectNoSitesAccessTextVisible() {
    await expect(
      this.page.getByText("You don't have access to any sites yet."),
    ).toBeInViewport()
  }

  async waitForSingpassErrorUrl() {
    await this.page.waitForURL("**/singpass?error=true")
  }

  async waitForAppHomeUrl() {
    const appUrl = env.NEXT_PUBLIC_APP_URL
    if (!appUrl) {
      throw new Error("NEXT_PUBLIC_APP_URL is required for e2e singpass tests")
    }
    await this.page.waitForURL(appUrl)
  }

  async clickSignInAfterOtp() {
    await this.signInButton().click()
  }

  async expectOnSingpassLinkingStep() {
    await expect(this.page).toHaveURL(/\/sign-in\/singpass(?:\?|$)/)
    await expect(this.singpassButton).toBeVisible()
  }

  /** Post-callback redirect lands on app root (`/`), not `/sign-in`. */
  async expectAppRootUrl() {
    await expect(this.page).toHaveURL(/\/$/)
  }
}
