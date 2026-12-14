import { expect, test as setup } from "@playwright/test"
import { ROLES, roleTag } from "~e2e/fixtures/auth"
import { mintStorageStateForRole } from "~e2e/fixtures/session-mint"

// One `setup:<role>` project per role runs this file, filtered to its own
// role by `grep`. Role projects depend on it, so a role is minted only when
// the selected tests need it.
for (const role of ROLES) {
  setup(`sign in as ${role}`, { tag: roleTag(role) }, async ({ baseURL }) => {
    expect(baseURL).toBeDefined()
    await mintStorageStateForRole({ role, baseURL: `${baseURL}` })
  })
}
