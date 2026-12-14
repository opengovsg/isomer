import { RuleTester } from "oxlint/plugins-dev"

import { noPageMethodsInTestsRule } from "./no-page-methods-in-tests.ts"

const tester = new RuleTester({
  languageOptions: { parserOptions: { lang: "ts" } },
})

tester.run("isomer/no-page-methods-in-tests", noPageMethodsInTestsRule, {
  valid: [
    "async ({ page }) => { const editor = new PageEditorPO(page) }",
    "async ({ page }) => { await setOfflineGrowthBookFeature(page, key, true) }",
    "async ({ page }) => { await page.clock.install({ time: new Date() }) }",
    "const parsed = { page: { title: 'x' } }; parsed.page.title = 'y'",
  ],
  invalid: [
    {
      code: "async ({ page }) => { await page.goto('/dashboard') }",
      errors: [{ messageId: "noPageMethods" }],
    },
    {
      code: "async ({ page: page2 }) => { await page2.goto('/dashboard') }",
      errors: [{ messageId: "noPageMethods" }],
    },
    {
      code: "async ({ page }) => { await page.clock.fastForward(1000) }",
      errors: [{ messageId: "noPageMethods" }],
    },
  ],
})
