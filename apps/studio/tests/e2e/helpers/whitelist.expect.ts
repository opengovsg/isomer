import { expect } from "@playwright/test"

import { getWhitelistEntry, getWhitelistExpiry } from "./whitelist.db"

export const expectWhitelistedVendorEmail = (email: string) =>
  expect
    .poll(async () => {
      const expiry = await getWhitelistExpiry(email)
      return expiry !== null && expiry > new Date()
    })
    .toBe(true)

export const expectWhitelistEntryAbsent = (email: string) =>
  expect.poll(() => getWhitelistEntry(email)).toBeUndefined()
