import { RuleTester } from "oxlint/plugins-dev"

import { noE2eDbWritesRule } from "./no-e2e-db-writes.ts"

const tester = new RuleTester({
  languageOptions: { parserOptions: { lang: "ts" } },
})

tester.run("isomer/no-e2e-db-writes", noE2eDbWritesRule, {
  valid: [
    "await db.selectFrom('User').selectAll().execute()",
    "await db.selectFrom('User').select('id').executeTakeFirst()",
    "await client.updateTable('User').set({}).execute()",
    "const seen = new Set(); seen.delete(id)",
    "const update = db.updateTable",
    "await db.user.findUnique({ where: { email } })",
    "await db.user.count()",
    "await db.$queryRaw`select 1`",
    "await client.user.update({})",
    "import { db as kdb } from '~/other/module'\nawait kdb.insertInto('User').values({}).execute()",
  ],
  invalid: [
    "await db.deleteFrom('User').where('id', '=', id).execute()",
    "await db.insertInto('User').values({}).execute()",
    "await db.updateTable('User').set({}).execute()",
    "await db.mergeInto('User').using('Tmp', 'a', 'b').execute()",
    "await db.with('c', (q) => q).deleteFrom('User').execute()",
    "await db['deleteFrom']('User').execute()",
    "await db.transaction().execute(async (tx) => tx)",
    "import { db as kdb } from '~/server/modules/database'\nawait kdb.insertInto('User').values({}).execute()",
    "await db.user.create({ data: {} })",
    "await db.user.upsert({ where: { id }, create: {}, update: {} })",
    "await db.user.deleteMany({})",
    "await db.$executeRaw`select 1`",
    "await db.$transaction([])",
    "await db?.user.delete({ where: { id } })",
  ].map((code) => ({ code, errors: [{ messageId: "write" }] })),
})
