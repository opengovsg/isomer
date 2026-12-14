import { type Page } from "@playwright/test"

export class NotFoundPO {
  constructor(private readonly page: Page) {}

  /** Navigate to a route that does not exist; returns the response. */
  async goto() {
    return this.page.goto("/not-found")
  }
}
