import { e2eFilename } from "./rules/e2e-filename.js"
import { noE2eDbWrites } from "./rules/no-e2e-db-writes.js"
import { noE2eLateClockInstall } from "./rules/no-e2e-late-clock-install.js"
import { noE2eLiteralRoleTag } from "./rules/no-e2e-literal-role-tag.js"
import { noE2eStorageState } from "./rules/no-e2e-storage-state.js"
import { noPageMethodsInTests } from "./rules/no-page-methods-in-tests.js"
import { noPositionalLocatorsInPo } from "./rules/no-positional-locators-in-po.js"

/** @type {import('eslint').ESLint.Plugin} */
const plugin = {
  meta: {
    name: "isomer-e2e",
  },
  rules: {
    "e2e-filename": e2eFilename,
    "no-e2e-db-writes": noE2eDbWrites,
    "no-e2e-late-clock-install": noE2eLateClockInstall,
    "no-e2e-literal-role-tag": noE2eLiteralRoleTag,
    "no-e2e-storage-state": noE2eStorageState,
    "no-page-methods-in-tests": noPageMethodsInTests,
    "no-positional-locators-in-po": noPositionalLocatorsInPo,
  },
}

export default plugin
