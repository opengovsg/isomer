import { expect } from "@playwright/test"
import { LoginPage } from "~e2e/fixtures/login"
import { test as base } from "~e2e/test"

const test = base.extend<{ loginPage: LoginPage }>({
  loginPage: async ({ page }, provide) => {
    await provide(new LoginPage(page))
  },
})

test("go to /sign-in", async ({ loginPage }) => {
  // Act
  await loginPage.gotoSignIn()

  // Assert
  await loginPage.expectStudioTitleVisible()
})

test("does not start Datadog RUM", async ({ loginPage }) => {
  // Act
  await loginPage.gotoSignIn()

  // Assert
  expect(await loginPage.getDatadogRumConfig()).toBeUndefined()
})

test("test 404", async ({ loginPage }) => {
  // Act
  const res = await loginPage.gotoNotFound()

  // Assert
  expect(res?.status()).toBe(404)
})
