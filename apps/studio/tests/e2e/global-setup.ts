import { resetE2EDatabase } from "~e2e/setup/db"
import { seedRolesForE2E } from "~e2e/setup/seed"

// Storage state is minted per role by the `setup:<role>` projects
// (auth.setup.ts), only for roles the selected tests need.
const globalSetup = async () => {
  await resetE2EDatabase()
  await seedRolesForE2E()
}

export default globalSetup
