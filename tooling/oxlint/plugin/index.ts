import { eslintCompatPlugin } from "@oxlint/plugins"

import { noWholeSitePropOnClientRule } from "./rules/no-whole-site-prop-on-client.ts"
import { oneHookPerFileRule } from "./rules/one-hook-per-file.ts"

export default eslintCompatPlugin({
  meta: { name: "isomer" },
  rules: {
    "one-hook-per-file": oneHookPerFileRule,
    "no-whole-site-prop-on-client": noWholeSitePropOnClientRule,
  },
})
