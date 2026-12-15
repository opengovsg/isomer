import { defineConfig } from "oxlint"

import baseConfig, { baseIgnorePatterns } from "./base.ts"

export default defineConfig({
  extends: [baseConfig],
  ignorePatterns: baseIgnorePatterns,
})
