import { eslintCompatPlugin } from "@oxlint/plugins"

import { oneHookPerFileRule } from "./rules/one-hook-per-file.ts"
import { testArrangeActAssertRule } from "./rules/test-arrange-act-assert.ts"
import { useDisclosureRenamedRule } from "./rules/use-disclosure-renamed.ts"

export default eslintCompatPlugin({
  meta: { name: "isomer" },
  rules: {
    "one-hook-per-file": oneHookPerFileRule,
    "test-arrange-act-assert": testArrangeActAssertRule,
    "use-disclosure-renamed": useDisclosureRenamedRule,
  },
})
