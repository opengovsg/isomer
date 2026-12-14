import { eslintCompatPlugin } from "@oxlint/plugins"

import { e2eFilenameRule } from "./rules/e2e/e2e-filename.ts"
import { noE2eDbWritesRule } from "./rules/e2e/no-e2e-db-writes.ts"
import { noE2eLateClockInstallRule } from "./rules/e2e/no-e2e-late-clock-install.ts"
import { noE2eLiteralRoleTagRule } from "./rules/e2e/no-e2e-literal-role-tag.ts"
import { noE2eStorageStateRule } from "./rules/e2e/no-e2e-storage-state.ts"
import { noPageMethodsInTestsRule } from "./rules/e2e/no-page-methods-in-tests.ts"
import { noPositionalLocatorsInPoRule } from "./rules/e2e/no-positional-locators-in-po.ts"

export default eslintCompatPlugin({
  meta: { name: "isomer" },
  rules: {
    "e2e-filename": e2eFilenameRule,
    "no-e2e-db-writes": noE2eDbWritesRule,
    "no-e2e-late-clock-install": noE2eLateClockInstallRule,
    "no-e2e-literal-role-tag": noE2eLiteralRoleTagRule,
    "no-e2e-storage-state": noE2eStorageStateRule,
    "no-page-methods-in-tests": noPageMethodsInTestsRule,
    "no-positional-locators-in-po": noPositionalLocatorsInPoRule,
  },
})
