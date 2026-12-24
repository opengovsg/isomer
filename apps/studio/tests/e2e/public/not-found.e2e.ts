import { expect } from "@playwright/test"
import { test } from "~e2e/test"

test("unknown routes return 404", async ({ notFound }) => {
  // Act
  const res = await notFound.goto()

  // Assert
  expect(res?.status()).toBe(404)
})
