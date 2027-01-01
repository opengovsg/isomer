import { type Page } from "@playwright/test"

export class NotFoundPO {
  constructor(private readonly page: Page) {}

  async goto() {
    return this.page.goto("/not-found")
  }
}
