---
title: E2E test conventions (Studio Playwright suite)
category: Testing
type: best-practice
---

Rules and **violation smells** for `apps/studio/tests/e2e/` that the linter
**cannot** catch. Use when writing or reviewing e2e tests.

**Onboarding** (how to run tests, import paths, project layout, PO exports):
`apps/studio/tests/e2e/README.md`.

Everything mechanical is enforced by Oxlint (`apps/studio/oxlint.config.ts`) and is
**not repeated here**: file names and layout, `~e2e/` imports, `test` from
`~e2e/test`, no PO/DB imports in specs, read-only `.db.ts`, `page.route` only in
`helpers/network.ts`, no `page.*` in specs, `clock.install` before navigation,
`roleTag` instead of `storageState`/literal tags, and native, non-positional
locators in POs (`eslint-plugin-playwright` + the `isomer/*` rules in
`tooling/oxlint/plugin/`, following
[opengovsg/starter-kit](https://github.com/opengovsg/starter-kit/tree/main/tooling/oxlint)).
Fix lint errors at the source; don't disable them.

Update this file when the suite gains a **new pattern a lint rule can't
express**. If a rule could express it, add the rule instead.

## What goes where

The linter checks file **names**; it can't check what goes **inside** them.

| File                          | Holds                                                                  |
| ----------------------------- | ---------------------------------------------------------------------- |
| `<feature>/<screen>.po.ts`    | Page object used only by that feature                                  |
| `helpers/<screen>.po.ts`      | Page object used by two or more features (move it here then)           |
| `helpers/<entity>.db.ts`      | Read-only getters                                                      |
| `helpers/<entity>.factory.ts` | Writes: seed rows, provision/reset a site, set state the UI can't      |
| `helpers/<entity>.expect.ts`  | Complete polled assertions over `.db.ts` getters                       |
| `helpers/auth.ts`             | Roles, tags, sessions, cross-role flows (`withSeededPageEditorAsRole`) |
| `setup/*.ts`                  | One module per global-setup job (DB wipe, role seed, session mint)     |

- A topic folder (e.g. `dashboard/`) is allowed in place of `<feature>/` when a set of tests spans multiple resource types around one user-facing area (nav, search, sidebar). Don't force those into an existing resource-type folder.

## Network mocks

- **`beforeEach`**: when every test in the `describe` needs the same stub for the whole file or role block.
- **Arrange**: when only one test (or one scenario) needs a stub. Don't hoist it to `beforeEach` if sibling tests must see the real network.

## Welcome modal

Call `ensureUserOnboarded(TEST_EMAILS.<role>)` in `beforeEach` so the welcome modal does not block tests.

## Per-site isolation

Role-tagged specs that exercise a **site dashboard, settings, resources, collections, or users** get a dedicated site via `provisionE2ESite` in `beforeAll`. The e2e database is wiped once per run in `global-setup.ts`, so there is no per-test site teardown.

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

| Case                                | Examples                                            | Why                                                                    |
| ----------------------------------- | --------------------------------------------------- | ---------------------------------------------------------------------- |
| Unauthenticated / UI login          | `auth/*.e2e.ts`, `public/*.e2e.ts`                  | No role storage state or full sign-in flow                             |
| Godmode-only surfaces               | `godmode/access.e2e.ts`, `godmode/whitelist.e2e.ts` | Assert hub routes, redirects, or whitelist UI; no site tree under test |
| Godmode creates the site under test | `godmode/create-site.e2e.ts`                        | Site comes from the create-site mutation, not `provisionE2ESite`       |

`godmode/publishing.e2e.ts` and other specs that need a publishable site **do** use `provisionE2ESite` (or a helper built on it).

### Serial mode for shared mutable settings

When 2+ tests in the same `describe` mutate the **same** `siteId`'s persisted settings (e.g. fill a form + publish, then assert the saved value), add `test.describe.configure({ mode: "serial" })` right after the `describe` opens. Otherwise Playwright may run those tests in different workers or orders, racing writes to the same row. Not needed when tests only read, or when a `describe` has a single test. See `site/settings-*.e2e.ts` for the pattern.

## Settings publisher gate

Publisher permission gates for settings Publish buttons live in **one** file: `site/settings-permissions.e2e.ts`. Add new Publish-gated sections to `PUBLISH_GATED_SETTINGS_SECTIONS` in `site/site-settings.po.ts`. Don't repeat permission-gate tests in individual settings happy-path files.

When iterating the same Act/Assert over multiple sections (as `settings-permissions.e2e.ts` and `settings-common.e2e.ts` do over `PUBLISH_GATED_SETTINGS_SECTIONS`), register **one `test()` per section** via a `for` loop around `test(...)`, not multiple Acts in one test body.

## Role projects

Untagged tests run signed out under `unauthenticated` (`grepInvert: /@role:/`). Each role project filters on `roleTag(<role>)` and depends on a `setup:<role>` project that mints `storage-state/<role>.json` via `~e2e/setup/session` (no browser, no OTP). Playwright runs a setup project only when its role's tests are selected, so don't mint roles in `global-setup.ts`.

- Signed-out specs go in `auth/` or `public/` with no role tag. Don't put unauthenticated smoke tests in role-tagged files.

## Page objects

- **One PO per UI surface.** Register a new PO as a fixture in `test.ts`.
- Multi-step flows live on the PO for the screen they start on (`dashboard.createPageViaWizard`, `users.inviteCollaborator`), never duplicated across tests and never in a separate flows file.
- Constructor takes `Page`. **No DB writes in POs**: e.g. the test calls `setKnownOtp(email)` and passes the OTP to `SignInPO.fillToken`. A flow may read an ID back through a `.db.ts` getter.
- A PO wraps `page.goto` when it is the canonical entry onto its screen (`editor.open(siteId, pageId)`, `users.openInviteModal(siteId)`).
- Keep `page.clock.install` in the test before navigation; don't move it into a PO that runs after `goto`.

### When the linter rejects a locator

The linter bans positional and raw locators in POs but can't tell you the fix:

- **Control has no accessible name:** add one in the app (`aria-label={label}`, as in `JsonFormsBoxedGroupControl.tsx`) instead of working around it in the PO.
- **Same text in several places:** scope to the drawer, row, or group that owns the control (`getByRole("group", { name: "Filter 1" })`, `.filter({ has: activeField })`). If the container has no accessible name, name it in the app (`role="group"` + `aria-label`, as in `DraggableTagButton.Root` and `JsonFormsGroupLayout`).

| Need                                            | Use                                                                               |
| ----------------------------------------------- | --------------------------------------------------------------------------------- |
| Text that legitimately renders more than once   | `expectAnyVisible(locator)` from `helpers/locators.po.ts`                         |
| List order                                      | `await expect(items).toHaveText([...])` (checks count and order)                  |
| Chakra Switch/Radio with a hidden input         | `.check()` / `.uncheck()` / `.setChecked()` on the `checkbox`/`radio` role        |
| Tooltip on a disabled control                   | `hoverPosition(control)` from `helpers/locators.po.ts`                            |
| Toasts                                          | `waitForToastWithText` from `helpers/toast.po.ts`                                 |
| TipTap editor                                   | `getByRole("textbox", { name: "Rich text editor" })`                              |
| Bold/italic in the editor; underline or preview | `getByRole("strong"/"emphasis")`; `toHaveCSS(...)` where the tag has no ARIA role |

## DB assertions

**All** database assertions in `*.e2e.ts` go through helpers in `helpers/<entity>.expect.ts`. Each helper makes the whole assertion: it takes the expected value and polls (starter-kit style), so it can't be called without checking anything. Tests don't call `get*` / `list*` from `.db.ts` directly.

| Do                                                                          | Don't                                                   |
| --------------------------------------------------------------------------- | ------------------------------------------------------- |
| `await expectResourceTitle(id, "…")`                                        | `const row = await getResource(id); expect(row?.title)` |
| `await expectResourceByTitleMatches({ siteId, title }, { state: "Draft" })` | `await getResourceByTitle(...)` in the test             |
| `await expectResourceDeleted(id)` / `expectResourceExists(id)`              | A helper that returns `expect.poll(...)` for the caller |
| Add a new `expect*` in `<entity>.expect.ts` for a new field or condition    | Inline `expect.poll(() => get…)` in `*.e2e.ts`          |

Name each helper after what it checks, so the call reads as an assertion:

| Kind          | Name                               | Example                                                     |
| ------------- | ---------------------------------- | ----------------------------------------------------------- |
| Partial match | `expect<Entity>Matches(id, {…})`   | `expectDraftIndexPageMatches(id, { tagCategories: [...] })` |
| Exact value   | `expect<Entity><Field>(id, value)` | `expectSiteName(siteId, "x")`, `expectResourceTitle(id, t)` |
| Condition     | `expect<Entity><Condition>(id)`    | `expectResourceDeleted(id)`, `expectNavbarLacks(id, text)`  |

- `null` means "unset" for value helpers (`expectSiteGtmId(siteId, null)`); a negated condition gets a named helper (`expectNavbarLacks`)

## Violation smells

| Smell                                                                                 | Fix                                                  |
| ------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Hardcoded site ID or seed site name                                                   | `provisionE2ESite` + assert returned `siteId`        |
| Duplicated wizard/invite flow in a test                                               | Method on the PO for that screen                     |
| `get*` / `list*` from `.db.ts`, or `expect.poll(() => get…)`, in `*.e2e.ts`           | Matching `expect*` in `helpers/<entity>.expect.ts`   |
| `expect*` helper that returns a value or poll for the caller to assert                | Take the expected value and assert inside            |
| Workaround in a PO for a control with no accessible name                              | Add `aria-label` / `role` in the app                 |
| 2+ tests in one `describe` mutating the same shared `siteId` settings, no serial mode | `test.describe.configure({ mode: "serial" })`        |
| Publisher-gate test inside a settings happy-path file                                 | Add the section to `PUBLISH_GATED_SETTINGS_SECTIONS` |
