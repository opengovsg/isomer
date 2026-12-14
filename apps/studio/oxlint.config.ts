import type { OxlintConfig } from "oxlint"
import { defineConfig } from "oxlint"

import base from "@isomer/oxlint-config/base.json" with { type: "json" }
import {
  playwrightE2eRules,
  playwrightJsPlugins,
  playwrightRulesOff,
} from "@isomer/oxlint-config/playwright.ts"

export default defineConfig({
  // JSON imports widen severities to `string`.
  extends: [base as OxlintConfig],
  ignorePatterns: [
    ".next/**",
    "!.storybook/**",
    "./next-env.d.ts",
    "prisma/generated/prisma/**",
  ],
  overrides: [
    {
      files: ["**/*.js", "**/*.mjs", "**/*.ts", "**/*.tsx"],
      rules: {
        "react/react-in-jsx-scope": "off",
        "react-hooks/rules-of-hooks": "error",
        "react-hooks/exhaustive-deps": "warn",
        "@next/next/google-font-display": "warn",
        "@next/next/google-font-preconnect": "warn",
        "@next/next/next-script-for-ga": "warn",
        "@next/next/no-async-client-component": "warn",
        "@next/next/no-before-interactive-script-outside-document": "warn",
        "@next/next/no-css-tags": "warn",
        "@next/next/no-head-element": "warn",
        "@next/next/no-html-link-for-pages": "error",
        "@next/next/no-img-element": "warn",
        "@next/next/no-page-custom-font": "warn",
        "@next/next/no-styled-jsx-in-document": "warn",
        "@next/next/no-sync-scripts": "error",
        "@next/next/no-title-in-document-head": "warn",
        "@next/next/no-typos": "warn",
        "@next/next/no-unwanted-polyfillio": "warn",
        "@next/next/inline-script-id": "error",
        "@next/next/no-assign-module-variable": "error",
        "@next/next/no-document-import-in-page": "error",
        "@next/next/no-duplicate-head": "error",
        "@next/next/no-head-import-in-document": "error",
        "@next/next/no-script-component-in-head": "error",
        "node/no-process-env": "error",
        "no-restricted-imports": [
          "error",
          {
            paths: [
              {
                name: "process",
                importNames: ["env"],
                message:
                  "Use `import { env } from '~/env'` instead to ensure validated types.",
              },
              {
                name: "@chakra-ui/react",
                importNames: ["useToast"],
                message:
                  "Please use useToast from @opengovsg/design-system-react instead.",
              },
              {
                name: "@chakra-ui/react",
                importNames: [
                  "FormLabel",
                  "FormErrorMessage",
                  "FormHelperText",
                ],
                message:
                  "Please use FormLabel, FormErrorMessage, and FormHelperText from @opengovsg/design-system-react instead.",
              },
              {
                name: "@intercom/messenger-js-sdk",
                message:
                  "Use `~/lib/intercom` instead so calls fall back to a console.log when NEXT_PUBLIC_INTERCOM_APP_ID is absent (e.g. on staging).",
              },
              {
                name: "posthog-js",
                allowTypeImports: true,
                message:
                  "Use `captureSiteEvent` or `captureEvent` from `~/lib/posthogCapture` instead so site-scoped events keep their site group.",
              },
            ],
          },
        ],
      },
      globals: {
        React: "writable",
      },
      plugins: ["react", "nextjs", "node"],
    },
    {
      files: ["src/env.mjs"],
      rules: {
        "node/no-process-env": "off",
      },
      plugins: ["node"],
    },
    {
      files: [
        "playwright.config.ts",
        "vitest.config.ts",
        "tests/**/*.ts",
        "tests/**/*.tsx",
        ".storybook/**/*.ts",
        ".storybook/**/*.tsx",
        ".storybook/**/*.js",
        ".storybook/**/*.jsx",
      ],
      rules: {
        "node/no-process-env": "off",
      },
      plugins: ["node"],
    },
    {
      files: ["**/*.ts", "**/*.tsx"],
      rules: {
        "@typescript-eslint/prefer-nullish-coalescing": [
          "error",
          {
            ignorePrimitives: true,
          },
        ],
      },
      plugins: ["typescript"],
    },
    {
      files: [
        "**/*.stories.ts",
        "**/*.stories.tsx",
        "**/*.stories.js",
        "**/*.stories.jsx",
        "**/*.stories.mjs",
        "**/*.stories.cjs",
        "**/*.story.ts",
        "**/*.story.tsx",
        "**/*.story.js",
        "**/*.story.jsx",
        "**/*.story.mjs",
        "**/*.story.cjs",
      ],
      rules: {
        "react-hooks/rules-of-hooks": "off",
        "import/no-anonymous-default-export": "off",
        "storybook/await-interactions": "error",
        "storybook/context-in-play-function": "error",
        "storybook/default-exports": "error",
        "storybook/hierarchy-separator": "warn",
        "storybook/no-redundant-story-name": "warn",
        "storybook/no-renderer-packages": "error",
        "storybook/prefer-pascal-case": "warn",
        "storybook/story-exports": "error",
        "storybook/use-storybook-expect": "error",
        "storybook/use-storybook-testing-library": "error",
      },
      jsPlugins: ["eslint-plugin-storybook"],
      plugins: ["react", "import"],
    },
    {
      files: [
        ".storybook/main.js",
        ".storybook/main.cjs",
        ".storybook/main.mjs",
        ".storybook/main.ts",
      ],
      rules: {
        "storybook/no-uninstalled-addons": "error",
      },
      jsPlugins: ["eslint-plugin-storybook"],
    },
    {
      files: ["tests/e2e/**/*.ts"],
      jsPlugins: [
        {
          name: "isomer",
          specifier: "@isomer/oxlint-config/plugin",
        },
        ...playwrightJsPlugins,
      ],
      rules: {
        ...playwrightE2eRules,
        "playwright/expect-expect": [
          "error",
          {
            assertFunctionPatterns: ["^expect"],
          },
        ],
        "isomer/e2e-filename": "error",
        "isomer/no-e2e-storage-state": "error",
        "isomer/no-e2e-late-clock-install": "error",
        "isomer/no-e2e-literal-role-tag": "error",
        "no-restricted-imports": [
          "error",
          {
            paths: [
              {
                name: "process",
                importNames: ["env"],
                message:
                  "Use `import { env } from '~/env'` instead to ensure validated types.",
              },
            ],
            patterns: [
              {
                group: ["../**"],
                message:
                  "Use the `~e2e/...` alias; only same-folder `./` is relative.",
              },
              {
                group: ["~/server/modules/database", "kysely", "kysely/*"],
                allowTypeImports: true,
                message:
                  "Import the database only from helpers/<entity>.db.ts, helpers/<entity>.factory.ts, or setup/. Add a getter on the .db.ts and assert in <entity>.expect.ts.",
              },
            ],
          },
        ],
        "no-restricted-properties": [
          "error",
          {
            object: "page",
            property: "route",
            message:
              "Call `page.route` from helpers/network.ts. Import that stub instead of routing inline.",
          },
          {
            object: "context",
            property: "route",
            message:
              "Call `page.route` from helpers/network.ts. Import that stub instead of routing inline.",
          },
          {
            object: "page",
            property: "routeFromHAR",
            message:
              "Call `page.routeFromHAR` from helpers/network.ts. Import that stub instead of routing inline.",
          },
          {
            object: "context",
            property: "routeFromHAR",
            message:
              "Call `page.routeFromHAR` from helpers/network.ts. Import that stub instead of routing inline.",
          },
          {
            object: "page",
            property: "routeWebSocket",
            message:
              "Call `page.routeWebSocket` from helpers/network.ts. Import that stub instead of routing inline.",
          },
          {
            object: "context",
            property: "routeWebSocket",
            message:
              "Call `page.routeWebSocket` from helpers/network.ts. Import that stub instead of routing inline.",
          },
        ],
      },
    },
    {
      files: ["tests/e2e/**/*.po.ts"],
      jsPlugins: [
        {
          name: "isomer",
          specifier: "@isomer/oxlint-config/plugin",
        },
      ],
      rules: {
        "isomer/no-positional-locators-in-po": "error",
        "no-restricted-properties": [
          "error",
          {
            property: "route",
            message:
              "Call `page.route` from helpers/network.ts. Import that stub instead of routing inline.",
          },
          {
            property: "routeFromHAR",
            message:
              "Call `page.routeFromHAR` from helpers/network.ts. Import that stub instead of routing inline.",
          },
          {
            property: "routeWebSocket",
            message:
              "Call `page.routeWebSocket` from helpers/network.ts. Import that stub instead of routing inline.",
          },
        ],
        "no-restricted-imports": [
          "error",
          {
            paths: [
              {
                name: "process",
                importNames: ["env"],
                message:
                  "Use `import { env } from '~/env'` instead to ensure validated types.",
              },
            ],
            patterns: [
              {
                group: ["../**"],
                message:
                  "Use the `~e2e/...` alias; only same-folder `./` is relative.",
              },
              {
                group: ["~/server/modules/database", "kysely", "kysely/*"],
                allowTypeImports: true,
                message:
                  "Import the database only from helpers/<entity>.db.ts, helpers/<entity>.factory.ts, or setup/. Add a getter on the .db.ts and assert in <entity>.expect.ts.",
              },
              {
                group: [
                  "**/sign-in.po",
                  "**/sign-in.po.ts",
                  "./sign-in.po",
                  "./sign-in.po.ts",
                ],
                message: "Only the auth/ specs cover the login UI.",
              },
            ],
          },
        ],
      },
    },
    {
      files: ["tests/e2e/test.ts"],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            paths: [
              {
                name: "process",
                importNames: ["env"],
                message:
                  "Use `import { env } from '~/env'` instead to ensure validated types.",
              },
            ],
            patterns: [
              {
                group: ["../**"],
                message:
                  "Use the `~e2e/...` alias; only same-folder `./` is relative.",
              },
              {
                group: ["~/server/modules/database", "kysely", "kysely/*"],
                allowTypeImports: true,
                message:
                  "Import the database only from helpers/<entity>.db.ts, helpers/<entity>.factory.ts, or setup/. Add a getter on the .db.ts and assert in <entity>.expect.ts.",
              },
              {
                group: [
                  "**/sign-in.po",
                  "**/sign-in.po.ts",
                  "./sign-in.po",
                  "./sign-in.po.ts",
                ],
                message: "Only the auth/ specs cover the login UI.",
              },
            ],
          },
        ],
      },
    },
    {
      files: ["tests/e2e/**/*.e2e.ts"],
      jsPlugins: [
        {
          name: "isomer",
          specifier: "@isomer/oxlint-config/plugin",
        },
      ],
      rules: {
        "isomer/no-page-methods-in-tests": "error",
        "no-restricted-imports": [
          "error",
          {
            paths: [
              {
                name: "process",
                importNames: ["env"],
                message:
                  "Use `import { env } from '~/env'` instead to ensure validated types.",
              },
              {
                name: "@playwright/test",
                importNames: ["test"],
                message:
                  "Import `test` from '~e2e/test', which adds the page-object fixtures.",
              },
            ],
            patterns: [
              {
                group: ["../**"],
                message:
                  "Use the `~e2e/...` alias; only same-folder `./` is relative.",
              },
              {
                group: ["~/server/modules/database", "kysely", "kysely/*"],
                allowTypeImports: true,
                message:
                  "Import the database only from helpers/<entity>.db.ts, helpers/<entity>.factory.ts, or setup/. Add a getter on the .db.ts and assert in <entity>.expect.ts.",
              },
              {
                group: ["**/*.po", "**/*.po.ts", "./*.po", "./*.po.ts"],
                allowTypeImports: true,
                message:
                  "Drive the screen through its fixture on `test` from ~e2e/test. Register the page object in test.ts. Only the auth/ specs import one (SignInPO).",
                allowImportNames: [
                  "ALL_SETTINGS_SECTIONS",
                  "PUBLISH_GATED_SETTINGS_SECTIONS",
                ],
              },
            ],
          },
        ],
      },
    },
    {
      files: ["tests/e2e/auth/*.e2e.ts"],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            paths: [
              {
                name: "process",
                importNames: ["env"],
                message:
                  "Use `import { env } from '~/env'` instead to ensure validated types.",
              },
              {
                name: "@playwright/test",
                importNames: ["test"],
                message:
                  "Import `test` from '~e2e/test', which adds the page-object fixtures.",
              },
            ],
            patterns: [
              {
                group: ["../**"],
                message:
                  "Use the `~e2e/...` alias; only same-folder `./` is relative.",
              },
              {
                group: ["~/server/modules/database", "kysely", "kysely/*"],
                allowTypeImports: true,
                message:
                  "Import the database only from helpers/<entity>.db.ts, helpers/<entity>.factory.ts, or setup/. Add a getter on the .db.ts and assert in <entity>.expect.ts.",
              },
              {
                group: [
                  "**/*.po",
                  "**/*.po.ts",
                  "./*.po",
                  "./*.po.ts",
                  "!./sign-in.po",
                  "!./sign-in.po.ts",
                ],
                allowTypeImports: true,
                message:
                  "Drive the screen through its fixture on `test` from ~e2e/test. Register the page object in test.ts. Only the auth/ specs import one (SignInPO).",
              },
            ],
          },
        ],
      },
    },
    {
      files: ["tests/e2e/helpers/auth.ts"],
      jsPlugins: [
        {
          name: "isomer",
          specifier: "@isomer/oxlint-config/plugin",
        },
      ],
      rules: {
        "isomer/no-e2e-literal-role-tag": "off",
        "isomer/no-e2e-storage-state": "off",
      },
    },
    {
      files: ["tests/e2e/helpers/network.ts"],
      rules: {
        "no-restricted-properties": "off",
      },
    },
    {
      files: ["tests/e2e/helpers/*.db.ts", "tests/e2e/helpers/*.factory.ts"],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            paths: [
              {
                name: "process",
                importNames: ["env"],
                message:
                  "Use `import { env } from '~/env'` instead to ensure validated types.",
              },
              {
                name: "@playwright/test",
                message:
                  ".db.ts and .factory.ts have no `expect`; assert in <entity>.expect.ts.",
              },
            ],
            patterns: [
              {
                group: ["../**"],
                message:
                  "Use the `~e2e/...` alias; only same-folder `./` is relative.",
              },
            ],
          },
        ],
      },
    },
    {
      files: ["tests/e2e/helpers/*.db.ts"],
      jsPlugins: [
        {
          name: "isomer",
          specifier: "@isomer/oxlint-config/plugin",
        },
      ],
      rules: {
        "isomer/no-e2e-db-writes": "error",
      },
    },
    {
      files: ["tests/e2e/setup/**"],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            paths: [
              {
                name: "process",
                importNames: ["env"],
                message:
                  "Use `import { env } from '~/env'` instead to ensure validated types.",
              },
            ],
            patterns: [
              {
                group: ["../**"],
                message:
                  "Use the `~e2e/...` alias; only same-folder `./` is relative.",
              },
            ],
          },
        ],
      },
    },
    {
      files: ["tests/e2e/setup/**/*.test.ts"],
      rules: {
        ...playwrightRulesOff,
      },
    },
  ],
})
