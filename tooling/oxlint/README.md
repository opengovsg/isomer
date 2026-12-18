# @isomer/oxlint-config

Shared **Oxlint** configuration for Isomer. This package **depends on** `oxlint` and `oxlint-tsgolint`. Workspaces that run lint only need `@isomer/oxlint-config` for those CLIs.

Workspaces whose `.oxlintrc.json` uses **`jsPlugins`: `eslint-plugin-storybook`** (for `storybook/*` rules) should list **`eslint-plugin-storybook`** in their own `devDependencies`—Oxlint loads that package via [JS plugins](https://oxc.rs/docs/guide/usage/linter/js-plugins); **ESLint itself is not required**.

Shared Isomer rules (for example `isomer/one-hook-per-file`) live in **`plugin/`** and are loaded from the `@isomer/oxlint-config/plugin` export (TypeScript source, same shape as starter-kit). `base.json` enables them through `jsPlugins`. There is no separate compile step.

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

### `isomer/one-hook-per-file`

Any TypeScript file may export at most one custom React hook (identifiers matching `use[A-Z0-9]…`, the same shape as Rules of Hooks, so `useFoo` and `use2FA` count and `userId` does not), except barrel files that only re-export hooks via `export { … } from "…"`. Type-only exports are ignored, and `export { useFoo as default }` counts `useFoo`.

Enabled repo-wide via `base.json`.

### `isomer/use-disclosure-renamed`

When destructuring the return value of Chakra / design-system `useDisclosure()` (including import aliases and `Namespace.useDisclosure()`), rename `isOpen`, `onOpen`, `onClose`, `onToggle`, `isControlled`, `getButtonProps`, and `getDisclosureProps` to descriptive names. Assigning the hook return to a single variable, using member access (`disclosure.isOpen`), or destructuring only after that assignment with aliases is allowed. Secondary destructuring from a disclosure variable without aliases is reported.

The rule matches callees whose local import was `useDisclosure` and any `*.useDisclosure()` member call; other functions named `useDisclosure` without such an import are still matched by the default callee name `useDisclosure`.

Enabled only in `apps/studio/.oxlintrc.json` (Studio is the sole consumer of `useDisclosure` today).

### `isomer/test-arrange-act-assert`

Every `it` / `test` callback (including `it.each`, tagged-template `each`, modifier chains such as `test.skip.each`, Vitest `test.runIf` / `test.skipIf`, and Playwright `test.fixme` / `test.fail`) in `*.test.ts`, `*.test.tsx`, `*.spec.ts`, and `*.spec.tsx` files must include at least one comment naming an Arrange, Act, or Assert phase, placed directly before a top-level statement in the callback body (or inside an otherwise empty block). Markers after the last statement or only inside nested blocks or helpers are not counted. Combined markers such as `// Arrange / Act` or `// Arrange + Act` count; each line of a block comment is treated as its own marker segment. Within a cycle, markers must appear in Arrange → Act → Assert order. After Assert, another cycle may start with Arrange or Act, so Act → Assert → Act → Assert is valid. Going back to Arrange after Act, before an Assert, is not. A marker sits on the line directly above the code it marks; a blank line after the comment is reported. Every marker after the first in a test needs a blank line above it. A trailing note (`Arrange:`, `Arrange —`, `Arrange (...)`, `Act - note`) still counts. A sentence that only starts with those words, or a hyphenated word such as `Assert-style`, does not. The blank line above a later marker may sit above a note comment attached to that marker. A blank line earlier in the test does not count. Playwright `test.skip` / `test.fixme` / `test.fail` calls whose first argument is a condition callback are annotations, not test bodies (the description string is optional). Storybook `play` functions are out of scope (they are not `it` / `test` callbacks). There is no short-test exemption.

Enabled repo-wide on test file globs via `base.json`.

```bash
pnpm --filter @isomer/oxlint-config test
pnpm --filter @isomer/oxlint-config typecheck
```
