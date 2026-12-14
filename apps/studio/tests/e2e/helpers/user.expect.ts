import { expect } from "@playwright/test"

import { getActiveUserPermissionOnSite, getUserRoleOnSite } from "./user.db"

type Role = Awaited<ReturnType<typeof getUserRoleOnSite>>

export const expectUserRoleOnSite = (
  siteId: number,
  email: string,
  role: NonNullable<Role>,
) => expect.poll(() => getUserRoleOnSite(siteId, email)).toBe(role)

export const expectUserAbsentOnSite = (siteId: number, email: string) =>
  expect.poll(() => getActiveUserPermissionOnSite(siteId, email)).toBeNull()
