import { expect } from "@playwright/test"

import { getWhitelistEntry, getWhitelistExpiry } from "./whitelist.db"

export const expectWhitelistedVendorEmail = (email: string) =>
  expect.poll(async () => {
    const expiry = await getWhitelistExpiry(email)
    if (!expiry) return null
    return expiry > new Date()
  })

export const expectWhitelistEntryAbsent = (email: string) =>
  expect.poll(async () => {
    const row = await getWhitelistEntry(email)
    return row === undefined
  })
