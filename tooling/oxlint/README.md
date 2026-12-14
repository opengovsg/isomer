# @isomer/oxlint-config

Shared **Oxlint** configuration for Isomer. This package **depends on** `oxlint` and `oxlint-tsgolint`. Workspaces that run lint only need `@isomer/oxlint-config` for those CLIs.

Workspaces whose `.oxlintrc.json` uses **`jsPlugins`: `eslint-plugin-storybook`** (for `storybook/*` rules) should list **`eslint-plugin-storybook`** in their own `devDependencies`—Oxlint loads that package via [JS plugins](https://oxc.rs/docs/guide/usage/linter/js-plugins); **ESLint itself is not required**.

Shared Isomer rules (for example the `isomer/*` Playwright E2E rules) live in **`plugin/`** and are loaded from the `@isomer/oxlint-config/plugin` export (TypeScript source, same shape as starter-kit). There is no separate compile step. The E2E rules are **not** enabled in `base.json`; `apps/studio/.oxlintrc.json` loads the plugin via `jsPlugins` and turns them on in `tests/e2e/**` overrides.

## Use in this monorepo

Add the config package to any workspace that runs lint:

```json
"devDependencies": {
  "@isomer/oxlint-config": "*"
}
```

Lint scripts should invoke the hoisted CLI (same as with ESLint):

```json
"scripts": {
  "lint": "oxlint --type-aware .",
  "lint:fix": "oxlint --type-aware --fix ."
}
```

`oxlint` is provided transitively via this package and appears under the root `node_modules/.bin` after `pnpm install`.

## Extend shared presets in `.oxlintrc.json`

Oxlint merges `extends` from left to right; paths are resolved **relative to the `.oxlintrc.json` file**.

In this monorepo, workspace packages live two levels under the repo root (`apps/*`, `packages/*`, `tooling/*`), so they use hoisted `node_modules` at the root:

```json
{
  "$schema": "../../node_modules/oxlint/configuration_schema.json",
  "extends": ["../../node_modules/@isomer/oxlint-config/base.json"],
  "ignorePatterns": [".next/**"],
  "overrides": []
}
```

Add package-specific `ignorePatterns` and `overrides` only—**`base.json`** already sets `options.typeAware`, env, default ignores (`dist`, `**/*.config.*`), and the shared JS/TS/test rule blocks.

If a package sits at another depth, adjust the `../../` prefix (or use `./node_modules/...` when the dependency is linked next to that package).

### Other repositories

1. Add the dependency (publish `@isomer/oxlint-config` or use `file:` / git / workspace protocol).
2. In `.oxlintrc.json`, use `extends` as above, then add app-specific `ignorePatterns`, `overrides`, and `rules`.

Type-aware linting requires `oxlint-tsgolint` (already a dependency of this package). Run:

```bash
oxlint --type-aware
```

Or set `"options": { "typeAware": true }` in the root Oxlint config only.

## Exports

| Subpath                        | File              |
| ------------------------------ | ----------------- |
| `@isomer/oxlint-config/base`   | `base.json`       |
| `@isomer/oxlint-config/plugin` | `plugin/index.ts` |

Add more JSON presets under `tooling/oxlint/` and list them under `exports` in `package.json` as you split shared vs app-specific rules.

## Plugin

Custom rules use `@oxlint/plugins` (`defineRule`, `eslintCompatPlugin`) and `ESTree` types from that package. Vitest runs `RuleTester` from `oxlint/plugins-dev`.

### E2E rules (`plugin/rules/e2e/`)

Playwright convention rules for `apps/studio/tests/e2e` (specs are `*.e2e.ts`, page objects `*.po.ts`). The first five are ported from opengovsg/starter-kit's `acme/*` rules, adapted to Isomer; the last two are Isomer-only.

| Rule                                  | What it enforces                                                                                                                                      |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `isomer/e2e-filename`                 | Only the filenames the e2e README lays out under `tests/e2e/`. Allows one shard subdirectory under a feature (e.g. `page/blocks/x.e2e.ts`).           |
| `isomer/no-e2e-db-writes`             | `helpers/<entity>.db.ts` stays read-only: no Kysely/Prisma writes through `db` (or a local alias imported from `~/server/modules/database`).          |
| `isomer/no-e2e-late-clock-install`    | `clock.install()` runs before the first navigation, including navigations in earlier `beforeAll`/`beforeEach` hooks.                                  |
| `isomer/no-e2e-literal-role-tag`      | No hand-written `@role:` tags; use `roleTag(role)` from `~e2e/helpers/auth`.                                                                          |
| `isomer/no-e2e-storage-state`         | No `storageState` in `test.use` / `test.extend` / `newContext` / `newPage`; tag the describe with `roleTag(...)` instead.                             |
| `isomer/no-page-methods-in-tests`     | Specs don't call `page.*` (except `page.clock.install`); Playwright calls belong in page objects.                                                     |
| `isomer/no-positional-locators-in-po` | Page objects don't use `.first()` / `.last()` / literal `.nth(n)` on locators, unless narrowed by `.filter({ has })` or a generic `locator()` filter. |

```bash
pnpm --filter @isomer/oxlint-config test
pnpm --filter @isomer/oxlint-config typecheck
```
