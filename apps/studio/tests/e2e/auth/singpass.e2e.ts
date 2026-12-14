import { expect } from "@playwright/test"
import crypto from "crypto"
import {
  ensureUserOnboarded,
  insertUserWithoutSites,
  resetUserSingpassState,
  setUserSingpassUuid,
} from "~e2e/helpers/user.factory"
import { setKnownOtp } from "~e2e/helpers/verification-token.factory"
import { test as base } from "~e2e/test"

import { SignInPO } from "./sign-in.po"

const test = base.extend<{ signIn: SignInPO }>({
  signIn: async ({ page }, fixture) => {
    const signIn = new SignInPO(page)
    await fixture(signIn)
  },
})

test.fixme("first login with singpass should succeed", async ({ signIn }) => {
  // Arrange
  const editorEmail = "editor@open.gov.sg"
  await resetUserSingpassState(editorEmail)
  await signIn.gotoSignIn()

  // Act
  await signIn.fillEmail(editorEmail)
  await signIn.expectOtpVisible()
  await signIn.fillToken(await setKnownOtp(editorEmail))
  await signIn.signInButton().click()
  await signIn.defaultMockpassLogin()
  await signIn.clickContinueToStudio()

  // Assert
  await signIn.expectWelcomeModalVisible()
})

test.fixme("logins should not succeed when the uuid is different", async ({
  signIn,
}) => {
  // Arrange
  const editorEmail = "editor@open.gov.sg"
  await setUserSingpassUuid(editorEmail, crypto.randomUUID())
  await signIn.gotoSignIn()

  // Act
  await signIn.fillEmail(editorEmail)
  await signIn.expectOtpVisible()
  await signIn.fillToken(await setKnownOtp(editorEmail))
  await signIn.signInButton().click()
  await signIn.mockpassLoginWith()

  // Assert
  await signIn.waitForSingpassErrorUrl()
  await expect(signIn.singpassButton).toBeVisible()
})

test.fixme("subsequent login should succeed when the uuid matches", async ({
  signIn,
}) => {
  // Arrange
  const uuid = crypto.randomUUID()
  const editorEmail = "editor@open.gov.sg"
  await setUserSingpassUuid(editorEmail, uuid)
  await ensureUserOnboarded(editorEmail)
  await signIn.gotoSignIn()

  // Act
  await signIn.fillEmail(editorEmail)
  await signIn.expectOtpVisible()
  await signIn.fillToken(await setKnownOtp(editorEmail))
  await signIn.signInButton().click()
  await signIn.mockpassLoginWith(uuid)
  await signIn.waitForAppHomeUrl()

  // Assert
  await signIn.expectSitesHeadingVisible()
})

test.fixme("user should still be allowed to login even when there are no sites tied to them", async ({
  signIn,
}) => {
  // Arrange
  const email = `${crypto.randomUUID()}@open.gov.sg`
  await insertUserWithoutSites(email)
  await signIn.gotoSignIn()

  // Act
  await signIn.fillEmail(email)
  await signIn.expectOtpVisible()
  await signIn.fillToken(await setKnownOtp(email))
  await signIn.signInButton().click()
  await signIn.defaultMockpassLogin()
  await signIn.clickContinueToStudio()

  // Assert
  await signIn.expectWelcomeModalVisible()
  await signIn.expectNoSitesAccessTextVisible()
})
