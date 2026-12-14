import crypto from "crypto"
import { TEST_EMAILS } from "~e2e/fixtures/auth"
import { LoginPage } from "~e2e/fixtures/login"
import { setSingpassUuidFor } from "~e2e/fixtures/session-mint"
import { test as base } from "~e2e/test"
import { setKnownOtp } from "~e2e/utils"

const test = base.extend<{ loginPage: LoginPage }>({
  loginPage: async ({ page }, provide) => {
    await provide(new LoginPage(page))
  },
})

// Mockpass does not support FAPI 2.0 yet.
test.skip("email OTP + Singpass + Mockpass signs in editor", async ({
  loginPage,
}) => {
  // Arrange
  const email = TEST_EMAILS.editor
  const uuid = crypto.randomUUID()
  await setSingpassUuidFor(email, uuid)

  // Act
  await loginPage.gotoSignIn()
  await loginPage.fillEmail(email)
  await loginPage.expectOtpVisible()
  await loginPage.fillToken(await setKnownOtp(email))
  await loginPage.clickSignInAfterOtp()
  await loginPage.expectOnSingpassLinkingStep()
  await loginPage.mockpassLoginWith(uuid)

  // Assert
  await loginPage.expectAppRootUrl()
  await loginPage.expectSitesHeadingVisible()
})
