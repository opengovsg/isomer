import { expect, test } from "@playwright/test"
import { LoginPage } from "~e2e/fixtures/login"

test("go to /sign-in", async ({ page }) => {
  const loginPage = new LoginPage(page)

  // Act
  await loginPage.gotoSignIn()

  // Assert
  await loginPage.expectStudioTitleVisible()
})

test("does not start Datadog RUM", async ({ page }) => {
  // Act
  await page.goto("/sign-in")

  // Assert
  const rumConfig = await page.evaluate(() =>
    (
      window as Window & {
        DD_RUM?: { getInitConfiguration: () => unknown }
      }
    ).DD_RUM?.getInitConfiguration(),
  )
  expect(rumConfig).toBeUndefined()
})

test("test 404", async ({ page }) => {
  const loginPage = new LoginPage(page)

  // Act
  const res = await loginPage.gotoNotFound()

  // Assert
  expect(res?.status()).toBe(404)
})
