import { RuleTester } from "oxlint/plugins-dev"
import { describe, it } from "vitest"

import plugin from "./index.js"

RuleTester.describe = describe
RuleTester.it = it

const ruleTester = new RuleTester({
  languageOptions: {
    ecmaVersion: 2022,
    sourceType: "module",
  },
})

const { rules } = plugin

ruleTester.run("no-page-methods-in-tests", rules["no-page-methods-in-tests"], {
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
  ],
})

const asCases = (codes, errors) =>
  codes.map((code) => (errors ? { code, errors } : { code }))

const e2eRoot = "/tmp/e2e-filename-fixture/apps/studio/tests/e2e"

ruleTester.run("e2e-filename", rules["e2e-filename"], {
  valid: [
    "test.ts",
    "global-setup.ts",
    "auth.setup.ts",
    "helpers/auth.ts",
    "helpers/network.ts",
    "helpers/user.db.ts",
    "helpers/user.expect.ts",
    "helpers/verification-token.factory.ts",
    "helpers/shared.po.ts",
    "setup/db.ts",
    "setup/session.ts",
    "public/landing.po.ts",
    "billing/invoice.e2e.ts",
    "auth/Sign-in.e2e.ts",
    "page/blocks/block-crud.e2e.ts",
    "page/settings/seo.po.ts",
  ].map((rel) => ({ code: "export {}", filename: `${e2eRoot}/${rel}` })),
  invalid: [
    "admin/admin.spec.ts",
    "admin/admin.test.ts",
    "admin/admin.ts",
    "helpers/user.ts",
    "helpers/user.queries.ts",
    "helpers/foo.e2e.ts",
    "helpers/nested/user.db.ts",
    "setup/foo.e2e.ts",
    "setup/foo.po.ts",
    "page/blocks/deep/block-crud.e2e.ts",
    "page/blocks/utils.ts",
    "extra.ts",
  ].map((rel) => ({
    code: "export {}",
    filename: `${e2eRoot}/${rel}`,
    errors: [{ messageId: "suffix" }],
  })),
})

ruleTester.run("no-e2e-db-writes", rules["no-e2e-db-writes"], {
  valid: asCases([
    "await db.selectFrom('User').selectAll().execute()",
    "await db.selectFrom('User').select('id').executeTakeFirst()",
    "await client.updateTable('User').set({}).execute()",
    "const seen = new Set(); seen.delete(id)",
    "const update = db.updateTable",
  ]),
  invalid: asCases(
    [
      "await db.deleteFrom('User').where('id', '=', id).execute()",
      "await db.insertInto('User').values({}).execute()",
      "await db.updateTable('User').set({}).execute()",
      "await db.mergeInto('User').using('Tmp', 'a', 'b').execute()",
      "await db.with('c', (q) => q).deleteFrom('User').execute()",
      "await db['deleteFrom']('User').execute()",
      "await db.transaction().execute(async (tx) => tx)",
      "import { db as kdb } from '~/server/modules/database'\nawait kdb.insertInto('User').values({}).execute()",
    ],
    [{ messageId: "write" }],
  ),
})

ruleTester.run(
  "no-e2e-late-clock-install",
  rules["no-e2e-late-clock-install"],
  {
    valid: asCases([
      "test('x', async ({ page }) => { await page.clock.install(); await page.goto('/') })",
      "test('x', async ({ page, context }) => { await context.clock.install(); await page.goto('/') })",
      "test('x', async ({ page }) => { await page.clock.install({ time: new Date() }); await new SignInPO(page).goto() })",
      "test('x', async ({ page }) => { await page.clock.install(); await page.goto('/'); await page.clock.fastForward(1000) })",
      "test('x', async ({ page }) => { await page.goto('/'); await page.clock.setSystemTime(new Date()) })",
      "test('x', async ({ page }) => { await page.clock.install() })",
      "test.beforeEach(async ({ page }) => { await page.clock.install() }); test('x', async ({ page }) => { await page.goto('/') })",
      "test.afterEach(async ({ page }) => { await page.goto('/') }); test('x', async ({ page }) => { await page.clock.install() })",
      "test.beforeEach(async ({ page }) => { await page.clock.install() }); test.beforeEach(async ({ page }) => { await page.goto('/') })",
      "test.describe('a', () => { test.beforeEach(async ({ page }) => { await page.goto('/') }) }); test.describe('b', () => { test('x', async ({ page }) => { await page.clock.install() }) })",
      "test('a', async ({ page }) => { await page.goto('/') }); test('b', async ({ page }) => { await page.clock.install() })",
      "const go = async (page) => { await page.goto('/') }; test('x', async ({ page }) => { await page.clock.install(); await go(page) })",
      "test('x', async ({ page }) => { await page.goto('/'); await plugin.install() })",
    ]),
    invalid: [
      ...asCases(
        [
          "test('x', async ({ page }) => { await page.goto('/'); await page.clock.install() })",
          "test('x', async ({ page }) => { await page.reload(); await page.clock.install() })",
          "test('x', async ({ page, context }) => { await page.goto('/'); await context.clock.install() })",
          "test('x', async ({ page }) => { await Promise.all([page.goto('/'), page.clock.install()]) })",
          "test('x', async ({ page }) => { const po = new SignInPO(page); await po.goto(); await page.clock.install() })",
          "test('x', async ({ page }) => { await test.step('open', async () => { await page.goto('/') }); await page.clock.install() })",
          "class PO { async open() { await this.page.goto('/'); await this.page.clock.install() } }",
        ],
        [{ messageId: "afterNavigation" }],
      ),
      ...asCases(
        [
          "test.beforeEach(async ({ page }) => { await page.goto('/') }); test('x', async ({ page }) => { await page.clock.install() })",
          "test('x', async ({ page }) => { await page.clock.install() }); test.beforeEach(async ({ page }) => { await page.goto('/') })",
          "test.beforeAll(async ({ browser }) => { const p = await browser.newPage(); await p.goto('/') }); test('x', async ({ page }) => { await page.clock.install() })",
          "test.beforeEach(async ({ page }) => { await page.goto('/') }); test.describe('d', () => { test('x', async ({ page }) => { await page.clock.install() }) })",
        ],
        [{ messageId: "afterHookNavigation" }],
      ),
    ],
  },
)

ruleTester.run("no-e2e-literal-role-tag", rules["no-e2e-literal-role-tag"], {
  valid: asCases([
    "test.describe('x', { tag: roleTag('admin') }, () => {})",
    "test('x', { tag: ['@slow', roleTag('admin')] }, () => {})",
    "test.describe('x', { tag: '@slow' }, () => {})",
    "const re = /@role:/u",
    "const s = `role: ${role}`",
  ]),
  invalid: asCases(
    [
      "test.describe('x', { tag: '@role:admin' }, () => {})",
      "test('x', { tag: ['@slow', '@role:admin'] }, () => {})",
      "test.describe('x', { tag: `@role:${role}` }, () => {})",
      "const tag = '@role:' + role",
    ],
    1,
  ),
})

ruleTester.run("no-e2e-storage-state", rules["no-e2e-storage-state"], {
  valid: asCases([
    "test.use({ locale: 'en' })",
    "test.extend({ page: async ({ page }, use) => use(page) })",
    "browser.newContext({ locale: 'en' })",
    "test.use({ [key]: s })",
    "const o = { storageState: 1 }",
    "foo({ storageState: 'a.json' })",
    "test.use({ ...opts })",
  ]),
  invalid: asCases(
    [
      "test.use({ storageState: 'a.json' })",
      "test.use({ storageState })",
      "test.use({ ['storageState']: 'a.json' })",
      "test.describe('x', () => { test.use({ storageState: s }) })",
      "test.extend({ storageState: async ({}, use) => use('a.json') })",
      "browser.newContext({ storageState: s })",
      "browser.newPage({ storageState: s })",
    ],
    1,
  ),
})

ruleTester.run(
  "no-positional-locators-in-po",
  rules["no-positional-locators-in-po"],
  {
    valid: [
      "this.page.locator('div').filter({ hasText: /^Enable/ }).last().locator('xpath=..')",
      "this.page.locator('button').filter({ hasText: /Item 1/ }).first().click()",
      "this.page.getByRole('group').filter({ has: this.page.getByText('Topic') }).getByRole('combobox')",
      "async (links, index) => { await expect(links.nth(index)).toBeVisible() }",
      'this.page.getByRole("button", { name: "Save" }).click()',
    ],
    invalid: [
      {
        code: 'this.page.getByRole("textbox").first().fill("x")',
        errors: [{ messageId: "noPositionalLocator" }],
      },
      {
        code: 'this.page.locator("textarea").nth(1).fill("x")',
        errors: [{ messageId: "noPositionalLocator" }],
      },
      {
        code: 'this.page.getByRole("button", { name: "Add a link" }).first().click()',
        errors: [{ messageId: "noPositionalLocator" }],
      },
      {
        code: 'this.page.getByText("Saved").filter({ hasText: "Saved" }).first()',
        errors: [{ messageId: "noPositionalLocator" }],
      },
    ],
  },
)
