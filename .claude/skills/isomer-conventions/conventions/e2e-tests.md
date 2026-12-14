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

## File layout

- `tests/e2e/<module>/<surface>.test.ts` — one file per UI surface
- `fixtures/` — shared infrastructure; import via `~e2e/fixtures/<subpath>` (no root barrel)
- Import `test` from `~e2e/test` (page-object fixtures) and `expect` from `@playwright/test`

## Fixture layers

Put code in the right layer — wrong layer is a smell.

| Layer             | Import from                                     | Use for                                                   |
| ----------------- | ----------------------------------------------- | --------------------------------------------------------- |
| **Helpers**       | `~e2e/fixtures/helpers`                         | Multi-step flows crossing pages or modals                 |
| **Page objects**  | fixtures on `test` from `~e2e/test`             | Locators + actions on one UI surface                      |
| **DB fixtures**   | `~e2e/fixtures/<entity>`, `~e2e/fixtures/reset` | Arrange, read queries, poll assertions, site-scoped reset |
| **Network mocks** | `~e2e/fixtures/network`                         | Route stubs (S3 upload, GrowthBook)                       |

`~e2e/fixtures/reset` is for site-scoped reset helpers only — do not re-export other entities (e.g. import `ensureUserOnboarded` from `~e2e/fixtures/user`).

Entity folders (`resource/`, `site/`, `user/`, `whitelist/`, `role/`, `collection/`, …):

| File        | Purpose                         |
| ----------- | ------------------------------- |
| `seed.ts`   | Arrange inserts/setup           |
| `db.ts`     | Read queries, no `expect()`     |
| `expect.ts` | `expect.poll` assertion helpers |

Exceptions (do not “complete the trio” blindly): `site/` uses `provision.ts` instead of `seed.ts`; `role/` has only `seed.ts` for global role seeding in `global-setup.ts`.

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
- Use `resetSite*` from `~e2e/fixtures/reset` in `beforeEach` for idempotent settings state
- `provisionE2ESite` creates root + search pages so the dashboard loads

**Exceptions (no `provisionE2ESite` in the file):**

| Case                                | Examples                                                  | Why                                                                     |
| ----------------------------------- | --------------------------------------------------------- | ----------------------------------------------------------------------- |
| Unauthenticated / UI login          | `smoke.test.ts`, `singpass.test.ts`, `login-flow.test.ts` | No role storage state or full sign-in flow                              |
| Godmode-only surfaces               | `godmode/access.test.ts`, `godmode/whitelist.test.ts`     | Assert hub routes, redirects, or whitelist UI — no site tree under test |
| Godmode creates the site under test | `godmode/create-site.test.ts`                             | Site comes from the create-site mutation, not `provisionE2ESite`        |

`godmode/publishing.test.ts` and other specs that need a publishable site **do** use `provisionE2ESite` (or a helper built on it).

## Settings publisher gate

Publisher permission gates for settings Publish buttons live in **one** file: `site/settings-permissions.test.ts`. Add new Publish-gated sections to `PUBLISH_GATED_SETTINGS_SECTIONS` in `fixtures/po/site-settings.ts` — do not repeat permission-gate tests in individual settings happy-path files.

When iterating the same Act/Assert over multiple sections (as `settings-permissions.test.ts` and `settings-common.test.ts` do over `PUBLISH_GATED_SETTINGS_SECTIONS`), register **one `test()` per section** via a `for` loop around `test(...)` — not multiple Acts in one test body.

## Role projects and tags

Untagged tests run signed out under `unauthenticated` (`grepInvert: /@role:/`). One project per role sets `storageState` and filters with `grep: /@role:<role>\b/` (for example `/@role:admin\b/`). `roleTag("admin")` emits `@role:admin`.

Each role project depends on a `setup:<role>` project that runs `auth.setup.ts` to mint `storage-state/<role>.json` via `~e2e/fixtures/session-mint` — no browser and no OTP. Playwright runs a setup project only when its role's tests are selected, so do not mint roles in `global-setup.ts`.

| Do                                                                       | Don't                                                                                       |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| `{ tag: roleTag("admin") }` on each role `describe` — typed from `ROLES` | `test.use({ storageState: storageStateFor(...) })`, or raw `{ tag: "@role:admin" }` strings |
| Smoke in `smoke.test.ts` (no role tag)                                   | Unauthenticated smoke in role-tagged files                                                  |

## Page objects

- POs live in `fixtures/po/`. **One PO per UI surface**; multi-surface flows stay in `helpers.ts`.
- Tests take POs as fixtures from `~e2e/test` (`async ({ site }) => …`). Register a new PO in `test.ts`. Only the sign-in specs import `LoginPage`, via a local `test.extend`.
- Constructor takes `Page`. **No DB reads or writes in POs** — e.g. the test calls `setKnownOtp(email)` and passes the OTP to `LoginPage.fillToken`.
- A PO wraps `page.goto` when it is the canonical entry onto its screen (`editor.open(siteId, pageId)`, `users.openInviteModal(siteId)`).
- Class name vs file name can differ — e.g. `SitePO` is defined in `site-settings.ts` (not `site.ts`). New POs: add `fixtures/po/<name>.ts` and export from `fixtures/po/index.ts` (see README).

### `page.*` in test files

**Smell:** any `page.<method>(` in `tests/e2e/**/*.test.ts` outside the allowlist.

**Allowlist:**

| Call                                     | Why                                                                                                                                    |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `async ({ page })` fixture destructuring | Playwright test signature                                                                                                              |
| `page.clock.install` before navigation   | See [Reducing flakiness](#reducing-flakiness). Must run while the page is still `about:blank`, so it stays in the test ahead of `goto` |
| Documented infra exceptions in this file | e.g. `resetGrowthBookPage(page)` before GrowthBook-gated navigation                                                                    |

Everything else (`page.goto`, `getByRole`, `waitForURL`, …) belongs in `fixtures/po/` or `fixtures/helpers.ts`. Add the PO/helper method first, then call it from the test.

```bash
rg 'page\.\w+\(' apps/studio/tests/e2e --glob '*.test.ts'
```

## Reducing flakiness

Install `page.clock` before any navigation. `clock.install` injects `__pwClock` into frames that are idle, then calls `controller.install` on every frame. A frame that is mid-navigation is skipped for the inject and then throws `Cannot read properties of undefined (reading 'controller')` once that document commits. Call it while the page is still `about:blank`, before `goto` or `editor.open`. The init script replays the installed time on the next document, so the loaded page still sees it.

```ts
await page.clock.install({ time: SCHEDULE_TEST_FROZEN_TIME })
await editor.open(siteId, seededPage.id)
```

`page/schedule-publish.test.ts` is the reference. Do not move the call into a page object that runs after `goto`.

## DB assertions

**All** database assertions in `*.test.ts` go through `expect.poll` helpers in `fixtures/<entity>/expect.ts`. Tests do not call `get*` / `list*` from `db.ts` directly.

| Do                                                                    | Don't                                                   |
| --------------------------------------------------------------------- | ------------------------------------------------------- |
| `await expectResourceTitle(id).toBe("…")`                             | `const row = await getResource(id); expect(row?.title)` |
| `await expectResourceByTitle({ siteId, title }).toMatchObject({ … })` | `await getResourceByTitle(...)` in the test             |
| Add a new `expect*` in `expect.ts` when you need a new polled field   | Inline `expect.poll(() => db…)` in `*.test.ts`          |

Rules:

- `*.db.ts` is read-only — no `expect()` inside
- Setup/teardown mutations go in `seed.ts` or `~e2e/fixtures/reset`

Examples: `expectResource`, `expectResourceByTitle`, `expectResourceTitle`, `expectSiteName`, `expectUserRoleOnSite`.

## Violation smells

| Smell                                           | Fix                                                 |
| ----------------------------------------------- | --------------------------------------------------- |
| Hardcoded site ID or seed site name             | `provisionE2ESite` + assert returned `siteId`       |
| Duplicated wizard/invite flow in a test         | `helpers.ts` or PO                                  |
| `test.use({ storageState })`                    | `{ tag: roleTag(...) }` on `describe`               |
| `get*` / `list*` from `db.ts` in `*.test.ts`    | Matching `expect*` in `fixtures/<entity>/expect.ts` |
| Inline `db.selectFrom` in `*.test.ts`           | `fixtures/<entity>/db.ts` or `expect.ts`            |
| Inline `expect.poll(() => get…)` in `*.test.ts` | `fixtures/<entity>/expect.ts` helper                |
| `page.waitForURL` for dashboard nav             | `DashboardPO.expectOnFolder` / `expectOnPageEditor` |
| Any other `page.*` in `*.test.ts`               | PO or helper for that surface                       |
| `ensureUserOnboarded` from `reset`              | `~e2e/fixtures/user`                                |
| `page.clock.install` after navigation           | Move it before `goto` / `editor.open`               |
| `new SomePO(page)` in a test                    | PO fixture from `~e2e/test`                         |
