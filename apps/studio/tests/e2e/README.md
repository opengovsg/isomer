# E2E Tests

## Fixtures

| Module                       | Purpose                                                        |
| ---------------------------- | -------------------------------------------------------------- |
| `fixtures/user.ts`           | `ensureUserOnboarded(email)` — skip welcome modal              |
| `fixtures/reset.ts`          | Site-scoped DB reset helpers (`resetSiteAgencySettings`, etc.) |
| `fixtures/helpers.ts`        | Cross-surface UI flows (create page/folder, invite user)       |
| `fixtures/auth.ts`           | Role storage-state paths and `TEST_EMAILS`                     |
| `fixtures/seed.ts`           | Idempotent E2E role seeding                                    |
| `fixtures/site.po.ts`        | Site settings page object                                      |
| `fixtures/dashboard.po.ts`   | Site dashboard / resource table page object                    |
| `fixtures/page-editor.po.ts` | Page editor / publish page object                              |
| `fixtures/users.po.ts`       | Users / collaborators page object                              |
| `fixtures/godmode.po.ts`     | God Mode admin surfaces (create site, publishing, whitelist)   |
| `fixtures/site-admin.po.ts`  | Raw site admin JSON (`/sites/:id/admin`)                       |

## Structure

- `fixtures/` — reusable test infrastructure (login flow, page objects, role storage state).
- `storage-state/` — gitignored; populated by `global-setup.ts` with one signed-in cookie jar per role.
- `<module>/` — one directory per product area / CI shard (`site/`, `resource/`, `collection/`, `user/`, …).
- Name each file after the screen it drives, not the assertion (`collection/collection.test.ts`, not `required-tags-validation.test.ts`). Several scenarios for that screen live in the same file under `test.describe`. Add a second file only for a distinct part of the same area (`collection/collection-filters.test.ts`), not one file for the whole module.
- `resource/` is the site tree (pages, folders, delete/move/search). `collection/` is the collection wizard, items, filters, tags, display, and table.

## Adding tests for a new module

1. Identify the router's `__tests__/<module>.router.test.ts` file.
2. For each `describe` block, identify the user-facing UI surface (settings page, dashboard view, modal, …).
3. Write **one happy-path test per surface** (drive the UI, assert toast + persisted state).
4. Write **one permission-gate test per surface** for the most restrictive role boundary that has UI signal.
5. Do **not** translate validation-error or audit-log scenarios — those stay in integration tests.

## Page objects vs. generic Playwright calls

A `.po.ts` method wraps `page.goto`/`page.waitForURL` **only when it's the
canonical entry point onto that PO's surface**, reused across tests (e.g.
`SitePO.gotoSettings`, `DashboardPO.gotoSite`, `UsersPO.goto`). These exist so
every test lands on the surface the same way, and so a route change is a
one-line fix instead of a multi-file find-and-replace.

Generic, one-off Playwright calls — `page.reload()`, ad hoc `page.goto(...)`
to a path with no dedicated PO, a `page.waitForURL(...)` just confirming
state after an action — stay inline in the test as plain `page.*` calls.
Wrapping them in a PO method adds a layer with no app-specific knowledge to
encapsulate.

## Role projects and `@role:` tags

Auth is wired through Playwright **projects**, not per-file `test.use({ storageState })`.

`roleTag("admin")` emits `@role:admin`. The `role:` prefix keeps role tags from colliding with any other `@…` tag.

| Project                                                        | How tests are selected              | Auth                                                 |
| -------------------------------------------------------------- | ----------------------------------- | ---------------------------------------------------- |
| `unauthenticated`                                              | `testMatch: /smoke\.test\.ts/`      | none                                                 |
| `singpass`                                                     | `testMatch: /singpass\.test\.ts/`   | none (suite skipped)                                 |
| `login-flow`                                                   | `testMatch: /login-flow\.test\.ts/` | none (test skipped until Mockpass supports FAPI 2.0) |
| `admin`, `editor`, `publisher`, `nomember`, `core`, `migrator` | `grep: /@role:<role>\b/`            | `storageState` for that role                         |

**New tests must use `roleTag(...)` on `test.describe`**, not `test.use({ storageState })`:

```ts
import { roleTag } from "../fixtures/auth"

test.describe("admin", { tag: roleTag("admin") }, () => {
  test("...", async ({ page }) => {
    /* project supplies admin cookies */
  })
})

test.describe("publisher", { tag: roleTag("publisher") }, () => {
  test("...", async ({ page }) => {
    /* ... */
  })
})
```

`roleTag` is typed against `ROLES` in `fixtures/auth.ts`, so an unknown role fails at compile time.

Run a single role: `pnpm exec playwright test --project=admin`.

## Why storage-state, not per-test login

OTP + Mockpass adds several seconds per full UI login. Without storage state, a 10-test suite spends most of its time on auth. **Global setup** programmatically mints one Playwright `storage-state/<role>.json` per role the shard needs (iron-session cookie + client `is-logged-in` flag)—no browser, no OTP UI. **Role projects** reuse those jars via project `storageState`.

**Login coverage** lives in `login-flow.test.ts` (root CI shard, `login-flow` project, no preloaded storage state). That happy-path through email OTP → Singpass → Mockpass is skipped until Mockpass supports FAPI 2.0. Router integration tests still cover validation and error paths.

## Why we still keep integration tests

E2E covers user-visible behavior. Integration tests cover server-side correctness: audit log shape, GTM ID validation, role-boundary 401/403/404 codes, SearchSG side effects. We need both layers. Translating every integration scenario to e2e would triple CI time without adding meaningful signal.

## Known footguns

- **`singpass.test.ts`'s `beforeEach` blanks every user's `name`/`phone`/`singpassUuid`** in the shared test DB. Because tests share a database, a suite that runs after it sees blanked profiles. Tests that need a non-empty profile (to skip the welcome modal) must re-populate it in their own `beforeEach`. See `site/settings-agency.test.ts` for the pattern.
- **`storage-state/` is gitignored but persists across local runs**. If you switch your local DB target away from the test DB, delete the cookie jars before running again: `rm apps/studio/tests/e2e/storage-state/*.json` (the `.gitignore` is preserved).

## Open follow-ups

- **Admin dashboard bypass in `settings-agency.test.ts`.** Resolved — tests navigate directly to the provisioned site settings URL.
- **`.chakra-switch` selector in `settings-notification.test.ts`.** Couples the test to Chakra UI's class naming. Right fix is upstream: add an `aria-label` to the Switch in the FormBuilder render path for optional object groups, then update the locator to `getByRole("switch", { name: ... })`.
