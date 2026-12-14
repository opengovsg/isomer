import crypto from "crypto"
import {
  setupAdminPermissions,
  setupEditorPermissions,
  setupUser,
} from "tests/integration/helpers/seed"
import { MOCK_STORY_DATE } from "tests/msw/constants"
import { db } from "~/server/modules/database"
import { IsomerAdminRole } from "~prisma/generated/generatedEnums"

export const uniqueInviteeEmail = () =>
  `e2e-invitee-${crypto.randomUUID().slice(0, 8)}@open.gov.sg`

export const uniqueVendorEmail = () =>
  `e2e-vendor-${crypto.randomUUID().slice(0, 8)}@vendor.example.com`

export const uniqueLoggedInUserEmail = () =>
  `e2e-logged-in-${crypto.randomUUID().slice(0, 8)}@open.gov.sg`

export const uniqueIsomerAdminEmail = () =>
  `e2e-isomer-admin-${crypto.randomUUID().slice(0, 8)}@open.gov.sg`

export const seedLoggedInEditorOnSite = async ({
  siteId,
  email = uniqueLoggedInUserEmail(),
}: {
  siteId: number
  email?: string
}) => {
  const user = await setupUser({
    email,
    name: "Logged In User",
    lastLoginAt: MOCK_STORY_DATE,
  })
  await setupEditorPermissions({ userId: user.id, siteId })
  return { email, userId: user.id }
}

export const seedIsomerAdminOnSite = async ({
  siteId,
  email = uniqueIsomerAdminEmail(),
}: {
  siteId: number
  email?: string
}) => {
  const user = await setupUser({
    email,
    name: "E2E Isomer Admin",
    lastLoginAt: MOCK_STORY_DATE,
  })
  await setupAdminPermissions({ userId: user.id, siteId })
  await db
    .insertInto("IsomerAdmin")
    .values({
      userId: user.id,
      role: IsomerAdminRole.Core,
      expiry: null,
    })
    .execute()
  return { email, userId: user.id }
}

export const seedManyEditorsOnSite = async ({
  siteId,
  count,
}: {
  siteId: number
  count: number
}) => {
  return Promise.all(
    Array.from({ length: count }, async () => {
      const email = `e2e-bulk-${crypto.randomUUID().slice(0, 8)}@open.gov.sg`
      const user = await setupUser({ email, name: "E2E Bulk User" })
      await setupEditorPermissions({ userId: user.id, siteId })
      return email
    }),
  )
}

export const insertUserWithoutSites = (email: string) =>
  db
    .insertInto("User")
    .values({
      email,
      id: crypto.randomUUID().toString(),
      name: "",
      phone: "",
    })
    .execute()

const E2E_USER_NAME = "test-e2e"
const E2E_USER_PHONE = "82345678"

/** Exact emails only. LIKE e2e-invitee-% can delete another parallel test's user. */
export const deleteUsersByEmail = async (...emails: (string | undefined)[]) => {
  const list = emails.filter((email): email is string => !!email)
  if (list.length === 0) return

  const users = await db
    .selectFrom("User")
    .where("email", "in", list)
    .select(["id"])
    .execute()
  if (users.length === 0) return

  const ids = users.map((u) => u.id)
  await db.deleteFrom("IsomerAdmin").where("userId", "in", ids).execute()
  await db.deleteFrom("ResourcePermission").where("userId", "in", ids).execute()
  await db.deleteFrom("User").where("id", "in", ids).execute()
}

/** Set name + phone so the welcome modal does not block tests. */
export const ensureUserOnboarded = (email: string) =>
  db
    .updateTable("User")
    .set({ name: E2E_USER_NAME, phone: E2E_USER_PHONE })
    .where("email", "=", email)
    .execute()

/** Reset singpass first-login state for one user. */
export const resetUserSingpassState = (email: string) =>
  db
    .updateTable("User")
    .set({ name: "", phone: "", singpassUuid: null })
    .where("email", "=", email)
    .execute()

export const setUserSingpassUuid = (email: string, uuid: string) =>
  db
    .updateTable("User")
    .set({ singpassUuid: uuid })
    .where("email", "=", email)
    .execute()
