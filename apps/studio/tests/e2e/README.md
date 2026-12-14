# E2E Tests

Run from `apps/studio`:

```bash
pnpm test:e2e                              # all projects
pnpm exec playwright test --project=admin  # one role
pnpm exec playwright test tests/e2e/auth/sign-in.e2e.ts  # one file
```

Layout follows [opengovsg/starter-kit](https://github.com/opengovsg/starter-kit/tree/main/apps/web/tests/e2e).

## What goes where

| Doc                                                                                       | Purpose                                                                                       |
| ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| **This README**                                                                           | Run commands, directory layout, Playwright projects, where POs live                           |
| [E2E conventions](../../../../.claude/skills/isomer-conventions/conventions/e2e-tests.md) | Rules and violation smells for reviews and agents (layers, `page.*` ban, DB polls, role tags) |

You do **not** need to extend the conventions doc unless you introduce a new **rule** the suite should enforce.

## Layout

Import via the `~e2e/*` path alias (`apps/studio/tsconfig.json`); only same-folder imports are relative (`./sign-in.po`). There are no barrel files.

| Path                          | Holds                                                                                                                                  |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `test.ts`                     | Playwright `test` plus one fixture per page object (`async ({ dashboard }) => …`). Register a new page object here.                    |
| `<feature>/`                  | One folder per feature and CI shard (`site/`, `page/`, `collection/`, `auth/`, …): its tests and the page objects only it uses.        |
| `<feature>/<screen>.e2e.ts`   | Tests, named after the screen they drive (`settings-agency.e2e.ts`). Several scenarios per file.                                       |
| `<feature>/<screen>.po.ts`    | Page object for **one** screen: locators, actions and `expect*` assertions (`SitePO` in `site/site-settings.po.ts`).                   |
| `helpers/`                    | Helpers shared across features. Move a page object here once a second feature needs it (`dashboard.po.ts`, `page-editor.po.ts`).       |
| `helpers/auth.ts`             | `ROLES`, `TEST_EMAILS`, `roleTag`, `storageStateFor`, cross-role page-editor sessions.                                                 |
| `helpers/<entity>.db.ts`      | Read-only queries for persisted state.                                                                                                 |
| `helpers/<entity>.factory.ts` | Writes a test needs: seed rows, provision a site (`provisionE2ESite`), reset site settings, or set state the UI can't (`setKnownOtp`). |
| `helpers/<entity>.expect.ts`  | Complete assertions over `.db.ts` getters: each takes the expected value and polls.                                                    |
| `helpers/network.ts`          | `page.route` stubs (S3 upload, GrowthBook, tRPC failures).                                                                             |
| `global-setup.ts` + `setup/`  | Runs once per run: wipe the e2e DB (`setup/db.ts`), seed roles (`setup/seed.ts`). `setup/session.ts` mints session cookies.            |
| `auth.setup.ts`               | Mints one role's session cookie per `setup:<role>` project; runs only when selected tests need that role.                              |
| `storage-state/`              | Gitignored; the minted session cookie jars.                                                                                            |

```ts
import { expect } from "@playwright/test"
import { roleTag, TEST_EMAILS } from "~e2e/helpers/auth"
import { provisionE2ESite } from "~e2e/helpers/site.factory"
import { ensureUserOnboarded } from "~e2e/helpers/user.factory"
import { test } from "~e2e/test"

test.describe("admin", { tag: roleTag("admin") }, () => {
  test("…", async ({ dashboard }) => {
    await dashboard.gotoSite(siteId)
  })
})
```

## Page objects

- Tests get POs as fixtures on `test` from `~e2e/test` — they do not construct them. `SignInPO` is the exception: only the `auth/` specs drive the login UI, so they extend `test` locally with a `signIn` fixture.
- Tests do not call Playwright `page.*` except as allowed in the [conventions doc](../../../../.claude/skills/isomer-conventions/conventions/e2e-tests.md).
- `page/blocks/`, `page/settings/`, `page/flows/` — page editor E2E split across three CI shards (block matrix, meta/header settings, publish/create flows). Page objects shared by them stay in `page/`.

Key rules are enforced by Oxlint via the `isomer/*` rules from `@isomer/oxlint-config/plugin` (source in `tooling/oxlint/plugin/rules/e2e/`; enabled in `apps/studio/oxlint.config.ts`, alongside the `eslint-plugin-playwright` rules from `@isomer/oxlint-config/playwright.ts`).

## Role projects

Auth uses Playwright **projects**, not per-file `test.use({ storageState })`.

`roleTag("admin")` emits `@role:admin`. The `role:` prefix keeps role tags from colliding with any other `@…` tag.

| Project                                                        | How tests are selected                       | Auth                                               |
| -------------------------------------------------------------- | -------------------------------------------- | -------------------------------------------------- |
| `unauthenticated`                                              | `grepInvert: /@role:/` (every untagged test) | none                                               |
| `setup:<role>`                                                 | `auth.setup.ts`, `grep: /@role:<role>\b/`    | mints `storage-state/<role>.json`                  |
| `admin`, `editor`, `publisher`, `nomember`, `core`, `migrator` | `grep: /@role:<role>\b/`                     | `storageState` for that role, after `setup:<role>` |

Each role project depends on its `setup:<role>` project, so a run mints only the roles its selected tests need.

`auth/` and `public/` specs are untagged, so they run under `unauthenticated`. The Mockpass sign-in tests (`auth/singpass.e2e.ts` and the OTP + Singpass test in `auth/sign-in.e2e.ts`) are `test.fixme` until Mockpass supports FAPI 2.0 — remove `.fixme` locally to run against Mockpass.

Tag each role `describe` with `roleTag(...)` from `~e2e/helpers/auth` (typed from `ROLES`). Do not use `test.use({ storageState })` or raw `"@role:admin"` strings — see conventions doc.

## Adding tests for a new module

1. Identify the router's `__tests__/<module>.router.test.ts` file.
2. For each `describe` block, identify the user-facing UI surface (settings page, dashboard view, modal, …).
3. Add e2e coverage for user-visible flows on that surface (UI actions, toasts, persisted state).
4. Add permission tests where the UI shows a signal (hidden control, redirect, disabled action) — not every surface needs a dedicated gate test if another file already covers that boundary.
5. Do **not** translate validation-error or audit-log scenarios — those stay in integration tests.
6. If you add a new `tests/e2e/<feature>/` directory, add a matching `paths:` entry in the e2e-tests CI matrix (see `scripts/e2eCiCoverage.test.ts`).

## Why storage-state, not per-test login

OTP + Mockpass adds several seconds per full UI login. `auth.setup.ts` mints one `storage-state/<role>.json` per role the run needs (iron-session cookie, no browser). Role projects reuse those jars via project `storageState`. UI login coverage lives in `auth/sign-in.e2e.ts` (the Mockpass flow is skipped until Mockpass supports FAPI 2.0).

## Why we still keep integration tests

E2E covers user-visible behavior. Integration tests cover server-side correctness (audit logs, validation codes, side effects). Both layers are needed.

## Known footguns

- **`storage-state/` is gitignored but persists across local runs**. If you switch your local DB target away from the test DB, delete the cookie jars: `rm apps/studio/tests/e2e/storage-state/*.json`.
