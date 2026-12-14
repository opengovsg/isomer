import { RuleTester } from "oxlint/plugins-dev"

import { noPositionalLocatorsInPoRule } from "./no-positional-locators-in-po.ts"

const tester = new RuleTester({
  languageOptions: { parserOptions: { lang: "ts" } },
})

tester.run(
  "isomer/no-positional-locators-in-po",
  noPositionalLocatorsInPoRule,
  {
    valid: [
      "this.page.locator('div').filter({ hasText: /^Enable/ }).last().locator('xpath=..')",
      "this.page.locator('button').filter({ hasText: /Item 1/ }).first().click()",
      "this.page.getByRole('group').filter({ has: this.page.getByText('Topic') }).getByRole('combobox')",
      "async (links, index) => { await expect(links.nth(index)).toBeVisible() }",
      'this.page.getByRole("button", { name: "Save" }).click()',
    ],
    invalid: [
      'this.page.getByRole("textbox").first().fill("x")',
      'this.page.locator("textarea").nth(1).fill("x")',
      'this.page.getByRole("button", { name: "Add a link" }).first().click()',
      'this.page.getByText("Saved").filter({ hasText: "Saved" }).first()',
    ].map((code) => ({ code, errors: [{ messageId: "noPositionalLocator" }] })),
  },
)
