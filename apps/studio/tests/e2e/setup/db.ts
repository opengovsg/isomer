import { env } from "~/env.mjs"
import { db, sql } from "~/server/modules/database"

const E2E_DATABASE_NAME = "test"

export const resetE2EDatabase = async (): Promise<void> => {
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
