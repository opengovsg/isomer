import { defineConfig } from "oxlint"

import baseConfig, { baseIgnorePatterns } from "@isomer/oxlint-config/base"

export default defineConfig({
  extends: [baseConfig],
  ignorePatterns: baseIgnorePatterns,
})
