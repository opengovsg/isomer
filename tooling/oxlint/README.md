# @isomer/oxlint-config

Shared **Oxlint** configuration for Isomer. This package **depends on** `oxlint` and `oxlint-tsgolint`. Workspaces that run lint only need `@isomer/oxlint-config` for those CLIs.

Workspaces whose `oxlint.config.ts` uses **`jsPlugins`: `eslint-plugin-storybook`** (for `storybook/*` rules) should list **`eslint-plugin-storybook`** in their own `devDependencies`—Oxlint loads that package via [JS plugins](https://oxc.rs/docs/guide/usage/linter/js-plugins); **ESLint itself is not required**.

Shared Isomer rules (for example `isomer/one-hook-per-file`) live in **`plugin/`** and are loaded from the `@isomer/oxlint-config/plugin` export (TypeScript source, same shape as starter-kit). `base.ts` enables them through `jsPlugins`. There is no separate compile step.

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

## Extend the shared preset in `oxlint.config.ts`

TypeScript configs extend imported config objects, not file paths. Oxlint merges `extends` from left to right.

```ts
import { defineConfig } from "oxlint"

import baseConfig, { baseIgnorePatterns } from "@isomer/oxlint-config/base"

export default defineConfig({
  extends: [baseConfig],
  ignorePatterns: [...baseIgnorePatterns, ".next/**"],
})
```

Oxlint does not inherit `ignorePatterns` through `extends`, so each config spreads `baseIgnorePatterns` (`dist`) and then adds its own. Add package-specific `overrides` as needed. **`base.ts`** already sets `options.typeAware`, env, and the shared JS/TS/test rule blocks. Config files stay linted, matching the JSON preset, whose `**/*.config.*` ignore was not applied through `extends`.

### Other repositories

1. Add the dependency (publish `@isomer/oxlint-config` or use `file:` / git / workspace protocol).
2. In `oxlint.config.ts`, extend the preset as above, then add app-specific `ignorePatterns`, `overrides`, and `rules`.

Type-aware linting requires `oxlint-tsgolint` (already a dependency of this package). Run:

```bash
oxlint --type-aware
```

Or set `"options": { "typeAware": true }` in the root Oxlint config only.

## Exports

| Subpath                        | File              |
| ------------------------------ | ----------------- |
| `@isomer/oxlint-config/base`   | `base.ts`         |
| `@isomer/oxlint-config/plugin` | `plugin/index.ts` |

Add more TypeScript presets under `tooling/oxlint/` and list them under `exports` in `package.json` as you split shared vs app-specific rules.

## Plugin

Custom rules use `@oxlint/plugins` (`defineRule`, `eslintCompatPlugin`) and `ESTree` types from that package. Vitest runs `RuleTester` from `oxlint/plugins-dev`.

### `isomer/one-hook-per-file`

Any TypeScript file may export at most one custom React hook (identifiers matching `use[A-Z0-9]…`, the same shape as Rules of Hooks, so `useFoo` and `use2FA` count and `userId` does not), except barrel files that only re-export hooks via `export { … } from "…"`. Type-only exports are ignored, and `export { useFoo as default }` counts `useFoo`.

Enabled repo-wide via `base.ts`.

### `isomer/use-disclosure-renamed`

When destructuring the return value of Chakra / design-system `useDisclosure()` (including import aliases and `Namespace.useDisclosure()`), rename `isOpen`, `onOpen`, `onClose`, `onToggle`, `isControlled`, `getButtonProps`, and `getDisclosureProps` to descriptive names. Assigning the hook return to a single variable, using member access (`disclosure.isOpen`), or destructuring only after that assignment with aliases is allowed. Secondary destructuring from a disclosure variable without aliases is reported.

The rule matches callees whose local import was `useDisclosure` and any `*.useDisclosure()` member call; other functions named `useDisclosure` without such an import are still matched by the default callee name `useDisclosure`.

Enabled only in `apps/studio/oxlint.config.ts` (Studio is the sole consumer of `useDisclosure` today).

```bash
pnpm --filter @isomer/oxlint-config test
pnpm --filter @isomer/oxlint-config typecheck
```
