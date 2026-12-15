import { defineConfig } from "oxlint"

import baseConfig, { baseIgnorePatterns } from "@isomer/oxlint-config/base"

export default defineConfig({
  extends: [baseConfig],
  ignorePatterns: baseIgnorePatterns,
  overrides: [
    {
      files: ["**/*.js", "**/*.jsx"],
      rules: {
        "no-useless-escape": "warn",
      },
      globals: {
        __dirname: "readonly",
        __filename: "readonly",
        Buffer: "readonly",
        clearImmediate: "readonly",
        clearInterval: "readonly",
        clearTimeout: "readonly",
        console: "readonly",
        Intl: "readonly",
        process: "readonly",
        queueMicrotask: "readonly",
        setImmediate: "readonly",
        setInterval: "readonly",
        setTimeout: "readonly",
        TextDecoder: "readonly",
        TextEncoder: "readonly",
        URL: "readonly",
        URLSearchParams: "readonly",
        performance: "readonly",
      },
      env: {
        commonjs: true,
      },
    },
    {
      files: ["**/*.ts", "**/*.tsx"],
      rules: {
        "@typescript-eslint/no-unsafe-assignment": "warn",
        "@typescript-eslint/no-explicit-any": "warn",
        "@typescript-eslint/no-unsafe-call": "warn",
        "@typescript-eslint/no-unsafe-member-access": "warn",
        "@typescript-eslint/no-unsafe-return": "warn",
        "@typescript-eslint/no-unsafe-argument": "warn",
        "@typescript-eslint/await-thenable": "warn",
        "@typescript-eslint/prefer-nullish-coalescing": [
          "error",
          {
            ignorePrimitives: true,
          },
        ],
        "@typescript-eslint/no-unnecessary-condition": "warn",
        "no-unused-vars": "warn",
      },
      plugins: ["typescript"],
    },
  ],
})
