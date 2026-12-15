import { eslintCompatPlugin } from "@oxlint/plugins"

import { noJsonStringifyEqualityRule } from "./rules/no-json-stringify-equality.ts"
import { oneHookPerFileRule } from "./rules/one-hook-per-file.ts"

export default eslintCompatPlugin({
  meta: { name: "isomer" },
  rules: {
    "no-json-stringify-equality": noJsonStringifyEqualityRule,
    "one-hook-per-file": oneHookPerFileRule,
  },
})
