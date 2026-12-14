import { resetE2EDatabase } from "~e2e/setup/db"
import { seedRolesForE2E } from "~e2e/setup/seed"

const globalSetup = async () => {
  await resetE2EDatabase()
  await seedRolesForE2E()
}

export default globalSetup
