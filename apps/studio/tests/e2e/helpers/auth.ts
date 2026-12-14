import { type Browser, type BrowserContext, type Page } from "@playwright/test"
import path from "path"
import { fileURLToPath } from "url"

import { PageEditorPO } from "./page-editor.po"

export const ROLES = [
  "editor",
  "publisher",
  "admin",
  "nomember",
  "core",
  "migrator",
] as const
export type Role = (typeof ROLES)[number]

export const TEST_EMAILS: Record<Role, string> = {
  editor: "editor@open.gov.sg",
  publisher: "publisher@open.gov.sg",
  admin: "admin-e2e@open.gov.sg",
  nomember: "nomember-e2e@open.gov.sg",
  core: "core-e2e@open.gov.sg",
  migrator: "migrator-e2e@open.gov.sg",
}

export const roleTag = <R extends Role>(role: R): `@role:${R}` =>
  `@role:${role}`

const STORAGE_DIR = fileURLToPath(new URL("../storage-state", import.meta.url))

export const storageStateFor = (role: Role): string =>
  path.join(STORAGE_DIR, `${role}.json`)

export const openSeededPageEditorAsRole = async (
  browser: Browser,
  role: Role,
  siteId: number,
  pageId: string,
): Promise<RoleBrowserSession> => {
  const context = await browser.newContext({
    storageState: storageStateFor(role),
  })
  const page = await context.newPage()
  const editor = new PageEditorPO(page)
  await editor.open(siteId, pageId)
  return { context, page, editor }
}

export const withSeededPageEditorAsRole = async <T>(
  browser: Browser,
  role: Role,
  siteId: number,
  pageId: string,
  fn: (session: RoleBrowserSession) => Promise<T>,
): Promise<T> => {
  const session = await openSeededPageEditorAsRole(
    browser,
    role,
    siteId,
    pageId,
  )
  try {
    return await fn(session)
  } finally {
    await session.context.close()
  }
}

export interface RoleBrowserSession {
  context: BrowserContext
  page: Page
  editor: PageEditorPO
}
