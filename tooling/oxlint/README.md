# @isomer/oxlint-config

Shared **Oxlint** configuration for Isomer. This package depends on **oxlint** and **tsrs**; with Oxlint ≥ 1.92, type-aware rules use **tsrs-lint** automatically when `tsrs` is installed (see [tsrs type-aware lint](https://github.com/oxc-project/tsrs#type-aware-lint)).

Workspaces whose `.oxlintrc.json` uses **`jsPlugins`: `eslint-plugin-storybook`** (for `storybook/*` rules) should list **`eslint-plugin-storybook`** in their own `devDependencies`—Oxlint loads that package via [JS plugins](https://oxc.rs/docs/guide/usage/linter/js-plugins); **ESLint itself is not required**.

## Use in this monorepo

Add the config package to any workspace that runs lint:

```json
"devDependencies": {
  "@isomer/oxlint-config": "workspace:*"
}
```

Lint scripts invoke Oxlint directly (no custom wrapper):

```json
"scripts": {
  "lint": "oxlint --type-aware .",
  "lint:fix": "oxlint --type-aware --fix ."
}
```

`oxlint` and `tsrs` are provided via this package and appear under the root `node_modules/.bin` after `pnpm install`.

Optional: set `TSRS_FAST=1` (or export it in CI) when running Oxlint, as in the [tsrs README](https://github.com/oxc-project/tsrs#get-started). Whole-program typechecking stays on `tsrs --noEmit --fast` in each package’s `typecheck` script—not `oxlint --type-check`.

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

## Exports

| Subpath | File |
|--------|------|
| `@isomer/oxlint-config/base` | `base.json` |

Add more JSON presets under `tooling/oxlint/` and list them under `exports` in `package.json` as you split shared vs app-specific rules.