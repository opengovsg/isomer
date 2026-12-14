import type { Page } from "@playwright/test"
import { expectAnyVisible } from "~e2e/helpers/locators.po"

/** Chakra renders each toast as a `status` inside a `Notifications-*` region. */
export const toastWithText = (page: Page, text: string | RegExp) =>
  page
    .getByRole("region", { name: /^Notifications-/ })
    .getByRole("status")
    .filter({ hasText: text })

export const waitForToastWithText = (
  page: Page,
  text: string | RegExp,
  options?: { timeout?: number },
) => expectAnyVisible(toastWithText(page, text), options)
