import { env } from "~/env.mjs"
import { db, sql } from "~/server/modules/database"
import { seedRolesForE2E } from "~e2e/fixtures/role"

// The e2e suite's DATABASE_URL points at a `test` database that has no
// purpose other than e2e fixtures (a separate logical database from local
// dev's `app` database, inside the same docker-compose Postgres container),
// so wiping it completely at the start of every run is safe. The table list
// is derived dynamically from information_schema so this doesn't silently
// go stale as the schema evolves.
const E2E_DATABASE_NAME = "test"

const resetE2EDatabase = async (): Promise<void> => {
  // dotenv (used to load .env.test) does not override an already-set
  // DATABASE_URL by default, so a shell that already has the dev DATABASE_URL
  // exported would otherwise cause this to silently truncate the dev
  // database instead of the disposable e2e one.
  const databaseName = new URL(env.DATABASE_URL).pathname.replace(/^\//, "")
  if (databaseName !== E2E_DATABASE_NAME) {
    throw new Error(
      `Refusing to reset database: expected DATABASE_URL to point at the disposable "${E2E_DATABASE_NAME}" database, but it points at "${databaseName}". Check that .env.test is loaded before running e2e tests.`,
    )
  }

  const { rows: tables } = await sql<{
    table_name: string
  }>`
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_type = 'BASE TABLE'
      AND table_name != '_prisma_migrations'
  `.execute(db)

  if (tables.length === 0) return

  const tableList = sql.join(
    tables.map(({ table_name }) => sql.table(table_name)),
  )

  await db.executeQuery(
    sql`TRUNCATE TABLE ${tableList} RESTART IDENTITY CASCADE`.compile(db),
  )
}

// Storage state is minted per role by the `setup:<role>` projects
// (auth.setup.ts), only for roles the selected tests need.
const globalSetup = async () => {
  await resetE2EDatabase()
  await seedRolesForE2E()
}

export default globalSetup
