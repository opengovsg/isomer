---
title: E2E test conventions (Studio Playwright suite)
category: Testing
type: best-practice
---

Rules and **violation smells** for `apps/studio/tests/e2e/`. Use when writing or
reviewing e2e tests to catch deviations — not as a file catalog.

**Onboarding** (how to run tests, import paths, project layout, PO exports):
`apps/studio/tests/e2e/README.md`.

Update this file when the suite gains a **new enforceable pattern** (a rule or
smell), not when adding test cases or POs.

Enforced in CI via Oxlint (`eslint-plugin-isomer-e2e` + `no-restricted-imports` override on `tests/e2e/**/*.test.ts` in `apps/studio/.oxlintrc.json`). PO locator rules (`isomer-e2e/no-positional-locators-in-po` on `fixtures/po/**/*.ts`) are enforced at error level.

## File layout

Follows [opengovsg/starter-kit](https://github.com/opengovsg/starter-kit/tree/main/apps/web/tests/e2e). Only these filenames belong under `tests/e2e/`:

| Path                                          | Holds                                                              |
| --------------------------------------------- | ------------------------------------------------------------------ |
| `test.ts`, `global-setup.ts`, `auth.setup.ts` | Root files only                                                    |
| `<feature>/<screen>.e2e.ts`                   | Tests (`testMatch: **/*.e2e.ts`), one file per UI surface          |
| `<feature>/<screen>.po.ts`                    | Page object used only by that feature                              |
| `helpers/<screen>.po.ts`                      | Page object used by two or more features                           |
| `helpers/<entity>.db.ts`                      | Read-only queries, no `expect()` and no writes                     |
| `helpers/<entity>.factory.ts`                 | Writes: seed rows, provision/reset a site, set state the UI can't  |
| `helpers/<entity>.expect.ts`                  | `expect.poll` assertion helpers over `.db.ts` getters              |
| `helpers/auth.ts`, `helpers/network.ts`       | Roles/tags/sessions; `page.route` stubs                            |
| `setup/*.ts`                                  | One module per global-setup job (DB wipe, role seed, session mint) |

- Import via `~e2e/…`; only same-folder imports are relative (`./sign-in.po`). No barrel files.
- Import `test` from `~e2e/test` (page-object fixtures) and `expect` from `@playwright/test`.
- A topic folder (e.g. `dashboard/`) is allowed in place of `<feature>/` when a set of tests spans multiple resource types around one user-facing area (nav, search, sidebar) — don't force those into an existing resource-type folder.
- Do not add a file that fits none of the rows above (e.g. a `utils.ts` or a flows file) — put flows on the PO for the screen they start on.

### Network mocks

- **`beforeEach`** — when every test in the `describe` needs the same stub for the whole file or role block.
- **Arrange** — when only one test (or one scenario) needs a stub; do not hoist it to `beforeEach` if sibling tests must see the real network.

### Network mocks

- **`beforeEach`** — when every test in the `describe` needs the same stub for the whole file or role block.
- **Arrange** — when only one test (or one scenario) needs a stub; do not hoist it to `beforeEach` if sibling tests must see the real network.

## Welcome modal

Call `ensureUserOnboarded(TEST_EMAILS.<role>)` in `beforeEach` so the welcome modal does not block tests.

## Per-site isolation

Role-tagged specs that exercise a **site dashboard, settings, resources, collections, or users** get a dedicated site via `provisionE2ESite` in `beforeAll`. The e2e database is wiped once per run in `global-setup.ts` — no per-test site teardown.

```ts
let siteId: number

test.beforeAll(async () => {
  const site = await provisionE2ESite({ roles: [RoleType.Editor] })
  siteId = site.siteId
})
```

- `roles` maps to `TEST_EMAILS`; assert on returned `siteId` / `siteName`, not hardcoded seed site names or IDs
- Use `resetSite*` from `~e2e/helpers/site.factory` in `beforeEach` for idempotent settings state
- `provisionE2ESite` creates root + search pages so the dashboard loads

**Exceptions (no `provisionE2ESite` in the file):**

| Case                                | Examples                                            | Why                                                                     |
| ----------------------------------- | --------------------------------------------------- | ----------------------------------------------------------------------- |
| Unauthenticated / UI login          | `auth/*.e2e.ts`, `public/*.e2e.ts`                  | No role storage state or full sign-in flow                              |
| Godmode-only surfaces               | `godmode/access.e2e.ts`, `godmode/whitelist.e2e.ts` | Assert hub routes, redirects, or whitelist UI — no site tree under test |
| Godmode creates the site under test | `godmode/create-site.e2e.ts`                        | Site comes from the create-site mutation, not `provisionE2ESite`        |

`godmode/publishing.e2e.ts` and other specs that need a publishable site **do** use `provisionE2ESite` (or a helper built on it).

### Serial mode for shared mutable settings

When 2+ tests in the same `describe` mutate the **same** `siteId`'s persisted settings (e.g. fill a form + publish, then assert the saved value), add `test.describe.configure({ mode: "serial" })` right after the `describe` opens. Playwright may otherwise run those tests in different workers/order, racing writes to the same row. Not needed when tests only read, or when a `describe` has a single test — see `site/settings-common.e2e.ts`, `settings-footer.e2e.ts`, `settings-logo.e2e.ts`, `settings-navbar.e2e.ts`, `settings-notification.e2e.ts`, `settings-colours.e2e.ts`, `settings-integrations.e2e.ts`, `settings-redirects.e2e.ts`, `admin-save.e2e.ts` for the pattern.

## Settings publisher gate

Publisher permission gates for settings Publish buttons live in **one** file: `site/settings-permissions.e2e.ts`. Add new Publish-gated sections to `PUBLISH_GATED_SETTINGS_SECTIONS` in `site/site-settings.po.ts` — do not repeat permission-gate tests in individual settings happy-path files.

When iterating the same Act/Assert over multiple sections (as `settings-permissions.e2e.ts` and `settings-common.e2e.ts` do over `PUBLISH_GATED_SETTINGS_SECTIONS`), register **one `test()` per section** via a `for` loop around `test(...)` — not multiple Acts in one test body.

## Role projects and tags

Untagged tests run signed out under `unauthenticated` (`grepInvert: /@role:/`). One project per role sets `storageState` and filters with `grep: /@role:<role>\b/` (for example `/@role:admin\b/`). `roleTag("admin")` emits `@role:admin`.

Each role project depends on a `setup:<role>` project that runs `auth.setup.ts` to mint `storage-state/<role>.json` via `~e2e/setup/session` — no browser and no OTP. Playwright runs a setup project only when its role's tests are selected, so do not mint roles in `global-setup.ts`.

| Do                                                                       | Don't                                                                                       |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| `{ tag: roleTag("admin") }` on each role `describe` — typed from `ROLES` | `test.use({ storageState: storageStateFor(...) })`, or raw `{ tag: "@role:admin" }` strings |
| Signed-out specs in `auth/` or `public/` (no role tag)                   | Unauthenticated smoke in role-tagged files                                                  |

## Page objects

- **One PO per UI surface**, in `<feature>/<screen>.po.ts`; move it to `helpers/` once a second feature uses it.
- Tests take POs as fixtures from `~e2e/test` (`async ({ site }) => …`) and never construct them. Register a new PO in `test.ts`. Only the `auth/` specs import `SignInPO`, via a local `test.extend`.
- Multi-step flows live on the PO for the screen they start on (`dashboard.createPageViaWizard`, `users.inviteCollaborator`). Cross-role sessions are in `helpers/auth.ts` (`withSeededPageEditorAsRole`).
- Constructor takes `Page`. **No DB writes in POs** — e.g. the test calls `setKnownOtp(email)` and passes the OTP to `SignInPO.fillToken`. A flow may read an ID back through a `.db.ts` getter.
- A PO wraps `page.goto` when it is the canonical entry onto its screen (`editor.open(siteId, pageId)`, `users.openInviteModal(siteId)`).

### Locators: match by label, not position

Prefer `getByRole(role, { name })` / `getByLabel(...)` matched against the control's visible/aria label over positional locators like `getByRole("checkbox").first()/.last()` or `page.locator("textarea").nth(1)`. Positional locators silently point at the wrong element the moment a sibling control is added, reordered, or conditionally rendered. If the underlying component has no accessible name yet, add `aria-label={label}` to it (see `JsonFormsBoxedGroupControl.tsx`, `godmode/whitelist.tsx`) rather than falling back to position in the PO.

When several elements share the same visible text, **scope** to the drawer, row, or group that owns the control (`getByRole('group').filter({ has: ... })`, a row locator with `.filter({ has: activeField })`, etc.) instead of picking the first match. For smoke-level "text appears somewhere in preview" checks, use `expectAnyVisible` from `helpers/locators.po.ts` (polls `nth(i)` with a loop variable — allowed by the linter).

`isomer-e2e/no-positional-locators-in-po` enforces this at error level. Allowed exceptions:

| Pattern                                                       | Example                                                       | Why                                                                                 |
| ------------------------------------------------------------- | ------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `.filter({ has/hasNot: locator })`                            | `getByRole('group').filter({ has: page.getByText('Topic') })` | Structural scoping to a labelled region                                             |
| `.locator(tag).filter({ hasText })` then `.first()`/`.last()` | `locator('button').filter({ hasText: /Item 1/ }).first()`     | Narrows a generic tag before DOM traversal (e.g. gallery item rows, footer columns) |
| `.nth(index)` with a variable index                           | `links.nth(index)` in a reorder assertion                     | Intentional list-position checks                                                    |

Not allowed: bare `.first()`/`.last()`/literal `.nth(n)` on `getByRole`/`getByText`/`getByLabel`, or redundant `.filter({ hasText })` on the same locator just to satisfy the linter (e.g. `getByText('foo').filter({ hasText: 'foo' }).first()`).

### `page.*` in test files

**Smell:** any `page.<method>(` in `tests/e2e/**/*.e2e.ts` outside the allowlist.

**Allowlist:**

| Call                                     | Why                                                                                                                                    |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `async ({ page })` fixture destructuring | Playwright test signature                                                                                                              |
| `page.clock.install` before navigation   | See [Reducing flakiness](#reducing-flakiness). Must run while the page is still `about:blank`, so it stays in the test ahead of `goto` |
| Documented infra exceptions in this file | e.g. `resetGrowthBookPage(page)` before GrowthBook-gated navigation                                                                    |

Everything else (`page.goto`, `getByRole`, `waitForURL`, …) belongs in a page object. Add the PO method first, then call it from the test.

```bash
rg 'page\.\w+\(' apps/studio/tests/e2e --glob '*.e2e.ts'
```

## Reducing flakiness

Install `page.clock` before any navigation. `clock.install` injects `__pwClock` into frames that are idle, then calls `controller.install` on every frame. A frame that is mid-navigation is skipped for the inject and then throws `Cannot read properties of undefined (reading 'controller')` once that document commits. Call it while the page is still `about:blank`, before `goto` or `editor.open`. The init script replays the installed time on the next document, so the loaded page still sees it.

```ts
await page.clock.install({ time: SCHEDULE_TEST_FROZEN_TIME })
await editor.open(siteId, seededPage.id)
```

`page/schedule-publish.e2e.ts` is the reference. Do not move the call into a page object that runs after `goto`.

## DB assertions

**All** database assertions in `*.e2e.ts` go through `expect.poll` helpers in `helpers/<entity>.expect.ts`. Tests do not call `get*` / `list*` from `db.ts` directly.

| Do                                                                    | Don't                                                   |
| --------------------------------------------------------------------- | ------------------------------------------------------- |
| `await expectResourceTitle(id).toBe("…")`                             | `const row = await getResource(id); expect(row?.title)` |
| `await expectResourceByTitle({ siteId, title }).toMatchObject({ … })` | `await getResourceByTitle(...)` in the test             |
| Add a new `expect*` in `<entity>.expect.ts` for a new polled field    | Inline `expect.poll(() => db…)` in `*.e2e.ts`           |

Rules:

- `*.db.ts` is read-only — no `expect()` and no writes inside
- Setup/teardown mutations go in `helpers/<entity>.factory.ts`

Examples: `expectResource`, `expectResourceByTitle`, `expectResourceTitle`, `expectSiteName`, `expectUserRoleOnSite`.

## Violation smells

| Smell                                                                                 | Fix                                                                           |
| ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| File under `tests/e2e/` outside the layout table                                      | Rename/move it to fit the layout                                              |
| Hardcoded site ID or seed site name                                                   | `provisionE2ESite` + assert returned `siteId`                                 |
| Duplicated wizard/invite flow in a test                                               | Method on the PO for that screen                                              |
| `test.use({ storageState })`                                                          | `{ tag: roleTag(...) }` on `describe`                                         |
| `get*` / `list*` from `.db.ts` in `*.e2e.ts`                                          | Matching `expect*` in `helpers/<entity>.expect.ts`                            |
| Inline `db.selectFrom` in `*.e2e.ts`                                                  | `helpers/<entity>.db.ts` or `.expect.ts`                                      |
| Inline `expect.poll(() => get…)` in `*.e2e.ts`                                        | `helpers/<entity>.expect.ts` helper                                           |
| Writes in a `.db.ts` file                                                             | Move to `helpers/<entity>.factory.ts`                                         |
| `page.waitForURL` for dashboard nav                                                   | `DashboardPO.expectOnFolder` / `expectOnPageEditor`                           |
| Any other `page.*` in `*.e2e.ts`                                                      | PO for that surface                                                           |
| `page.clock.install` after navigation                                                 | Move it before `goto` / `editor.open`                                         |
| `new SomePO(page)` in a test                                                          | PO fixture from `~e2e/test`                                                   |
| `../` import inside `tests/e2e/`                                                      | `~e2e/…` alias                                                                |
| `.first()`/`.last()`/`.nth()` on a labeled control                                    | `getByRole(role, { name })` / `getByLabel`, adding `aria-label` if missing    |
| Redundant `.filter({ hasText }).first()` to bypass the positional-locator rule        | Scope to a drawer/row/group, or `expectAnyVisible` for duplicate preview text |
| 2+ tests in one `describe` mutating the same shared `siteId` settings, no serial mode | `test.describe.configure({ mode: "serial" })`                                 |
