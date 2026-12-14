# E2E Tests

Run from `apps/studio`:

```bash
pnpm test:e2e                              # all projects
pnpm exec playwright test --project=admin  # one role
```

## What goes where

| Doc                                                                                       | Purpose                                                                                       |
| ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| **This README**                                                                           | Run commands, import paths, directory layout, Playwright projects, where POs live             |
| [E2E conventions](../../../../.claude/skills/isomer-conventions/conventions/e2e-tests.md) | Rules and violation smells for reviews and agents (layers, `page.*` ban, DB polls, role tags) |

When you add a PO, export it from `fixtures/po/index.ts` and register it as a fixture in `test.ts`. When you add a fixture file, update the entity barrel. You do **not** need to extend the conventions doc unless you introduce a new **rule** the suite should enforce.

## Fixtures

Import via the `~e2e/*` path alias (`apps/studio/tsconfig.json`). Use **subpath barrels** — there is no root `fixtures/index.ts`.

| Import path                  | Purpose                                       |
| ---------------------------- | --------------------------------------------- |
| `~e2e/fixtures/auth`         | `TEST_EMAILS`, `roleTag`, storage state paths |
| `~e2e/fixtures/helpers`      | Multi-step UI flows (wizards, invite)         |
| `~e2e/test`                  | `test` with one fixture per page object       |
| `~e2e/fixtures/login`        | `LoginPage` (smoke / singpass / login-flow)   |
| `~e2e/fixtures/session-mint` | Mint role `storageState` in `auth.setup.ts`   |
| `~e2e/fixtures/network`      | Route stubs (S3 upload, GrowthBook)           |
| `~e2e/fixtures/reset`        | Site-scoped DB reset / cleanup helpers        |
| `~e2e/fixtures/po`           | Page objects (see below)                      |
| `~e2e/fixtures/collection`   | Collection seed / db helpers                  |
| `~e2e/fixtures/resource`     | Resource seed / db / expect                   |
| `~e2e/fixtures/site`         | Site provision, db queries, expect polls      |
| `~e2e/fixtures/user`         | User seed / db / expect / mutations           |
| `~e2e/fixtures/whitelist`    | Whitelist seed / db / expect                  |
| `~e2e/fixtures/role`         | Global role seeding (`seedRolesForE2E`)       |

```ts
import { expect } from "@playwright/test"
import { roleTag, TEST_EMAILS } from "~e2e/fixtures/auth"
import { provisionE2ESite } from "~e2e/fixtures/site"
import { ensureUserOnboarded } from "~e2e/fixtures/user"
import { test } from "~e2e/test"

test("…", async ({ dashboard }) => {
  await dashboard.gotoSite(siteId)
})
```

## Structure

- `fixtures/` — entity folders (`resource/`, `site/`, `user/`, …), `po/`, and cross-cutting files (`auth.ts`, `helpers.ts`, …).
- `test.ts` — Playwright `test` plus one fixture per page object. Register a new PO here.
- `global-setup.ts` — runs once per run: wipe the e2e DB, seed roles.
- `auth.setup.ts` — mints one role's session cookie per `setup:<role>` project.
- `storage-state/` — gitignored; the minted session cookie jars.
- `<module>/` — one directory per product area / CI shard (`site/`, `page/`, `resource/`, `collection/`, …). Each file covers a single UI surface (e.g. `site/settings-agency.test.ts`).

## Page objects

- Source: one class per file under `fixtures/po/`, exported from `fixtures/po/index.ts`.
- Tests get POs as fixtures on `test` from `~e2e/test` (`async ({ site, dashboard }) => …`) — they do not construct them. `LoginPage` is the exception: only the sign-in specs (`smoke`, `singpass`, `login-flow`) drive the login UI, so they extend `test` locally with a `loginPage` fixture.
- Tests do not call Playwright `page.*` except as allowed in the [conventions doc](../../../../.claude/skills/isomer-conventions/conventions/e2e-tests.md).

## Role projects

Auth uses Playwright **projects**, not per-file `test.use({ storageState })`.

`roleTag("admin")` emits `@role:admin`. The `role:` prefix keeps role tags from colliding with any other `@…` tag.

| Project                                                        | How tests are selected                       | Auth                                               |
| -------------------------------------------------------------- | -------------------------------------------- | -------------------------------------------------- |
| `unauthenticated`                                              | `grepInvert: /@role:/` (every untagged test) | none                                               |
| `setup:<role>`                                                 | `auth.setup.ts`, `grep: /@role:<role>\b/`    | mints `storage-state/<role>.json`                  |
| `admin`, `editor`, `publisher`, `nomember`, `core`, `migrator` | `grep: /@role:<role>\b/`                     | `storageState` for that role, after `setup:<role>` |

Each role project depends on its `setup:<role>` project, so a run mints only the roles its selected tests need.

`smoke.test.ts`, `singpass.test.ts` and `login-flow.test.ts` are untagged, so they run under `unauthenticated`. Every test in `singpass.test.ts`, and the one in `login-flow.test.ts`, is `test.skip` until Mockpass supports FAPI 2.0 — remove `.skip` locally to run against Mockpass.

Tag each role `describe` with `roleTag(...)` from `~e2e/fixtures/auth` (typed from `ROLES`). Do not use `test.use({ storageState })` or raw `"@role:admin"` strings — see conventions doc.

## Adding tests for a new module

1. Identify the router's `__tests__/<module>.router.test.ts` file.
2. For each `describe` block, identify the user-facing UI surface (settings page, dashboard view, modal, …).
3. Add e2e coverage for user-visible flows on that surface (UI actions, toasts, persisted state).
4. Add permission tests where the UI shows a signal (hidden control, redirect, disabled action) — not every surface needs a dedicated gate test if another file already covers that boundary.
5. Do **not** translate validation-error or audit-log scenarios — those stay in integration tests.
6. If you add a new `tests/e2e/<feature>/` directory, add a matching `paths:` entry in the e2e-tests CI matrix (see `scripts/e2eCiCoverage.test.ts`).

## Why storage-state, not per-test login

OTP + Mockpass adds several seconds per full UI login. `auth.setup.ts` mints one `storage-state/<role>.json` per role the run needs (iron-session cookie, no browser). Role projects reuse those jars via project `storageState`. UI login coverage lives in `login-flow.test.ts` (skipped until Mockpass supports FAPI 2.0).

## Why we still keep integration tests

E2E covers user-visible behavior. Integration tests cover server-side correctness (audit logs, validation codes, side effects). Both layers are needed.

## Known footguns

- **`storage-state/` is gitignored but persists across local runs**. If you switch your local DB target away from the test DB, delete the cookie jars: `rm apps/studio/tests/e2e/storage-state/*.json`.

## Open follow-ups

- **`.chakra-switch` in `settings-notification.test.ts`.** Couples the test to Chakra class naming. Upstream fix: add an `aria-label` on the Switch in FormBuilder, then use `getByRole("switch", { name: ... })`.
