import { eslintCompatPlugin } from "@oxlint/plugins"

import { noCrossFeatureImportsRule } from "./rules/no-cross-feature-imports.ts"
import { oneHookPerFileRule } from "./rules/one-hook-per-file.ts"

export default eslintCompatPlugin({
  meta: { name: "isomer" },
  rules: {
    "no-cross-feature-imports": noCrossFeatureImportsRule,
    "one-hook-per-file": oneHookPerFileRule,
  },
})
