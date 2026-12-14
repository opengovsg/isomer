import { expect, test as setup } from "@playwright/test"
import { ROLES, roleTag } from "~e2e/helpers/auth"
import { mintStorageStateForRole } from "~e2e/setup/session"

for (const role of ROLES) {
  setup(`sign in as ${role}`, { tag: roleTag(role) }, async ({ baseURL }) => {
    expect(baseURL).toBeDefined()
    await mintStorageStateForRole({ role, baseURL: `${baseURL}` })
  })
}
