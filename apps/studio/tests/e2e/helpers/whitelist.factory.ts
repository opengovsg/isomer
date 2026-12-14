import { db } from "~/server/modules/database"

export const whitelistVendorEmail = async (email: string) => {
  const expiry = new Date()
  expiry.setDate(expiry.getDate() + 90)
  await db
    .insertInto("Whitelist")
    .values({ email: email.toLowerCase(), expiry })
    .onConflict((oc) =>
      oc
        .column("email")
        .doUpdateSet((eb) => ({ expiry: eb.ref("excluded.expiry") })),
    )
    .execute()
}

/** Tear down vendor whitelist rows created during godmode E2E tests. */
export const deleteWhitelistedVendorEmails = async (...emails: string[]) => {
  if (emails.length === 0) return
  await db
    .deleteFrom("Whitelist")
    .where(
      "email",
      "in",
      emails.map((email) => email.toLowerCase()),
    )
    .execute()
}
