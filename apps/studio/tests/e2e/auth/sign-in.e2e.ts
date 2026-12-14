import { expect } from "@playwright/test"
import crypto from "crypto"
import { TEST_EMAILS } from "~e2e/helpers/auth"
import { setKnownOtp } from "~e2e/helpers/verification-token.factory"
import { setSingpassUuidFor } from "~e2e/setup/session"
import { test as base } from "~e2e/test"

import { SignInPO } from "./sign-in.po"

const test = base.extend<{ signIn: SignInPO }>({
  signIn: async ({ page }, provide) => {
    await provide(new SignInPO(page))
  },
})

test("go to /sign-in", async ({ signIn }) => {
  // Act
  await signIn.gotoSignIn()

  // Assert
  await signIn.expectStudioTitleVisible()
})

test("does not start Datadog RUM", async ({ signIn }) => {
  // Act
  await signIn.gotoSignIn()

  // Assert
  expect(await signIn.getDatadogRumConfig()).toBeUndefined()
})

// Mockpass does not support FAPI 2.0 yet.
test.fixme("email OTP + Singpass + Mockpass signs in editor", async ({
  signIn,
}) => {
  // Arrange
  const email = TEST_EMAILS.editor
  const uuid = crypto.randomUUID()
  await setSingpassUuidFor(email, uuid)

  // Act
  await signIn.gotoSignIn()
  await signIn.fillEmail(email)
  await signIn.expectOtpVisible()
  await signIn.fillToken(await setKnownOtp(email))
  await signIn.clickSignInAfterOtp()
  await signIn.expectOnSingpassLinkingStep()
  await signIn.mockpassLoginWith(uuid)

  // Assert
  await signIn.expectAppRootUrl()
  await signIn.expectSitesHeadingVisible()
})
