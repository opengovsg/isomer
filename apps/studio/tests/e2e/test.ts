import { test as base } from "@playwright/test"
import {
  CollectionLinkPO,
  CollectionPO,
  DashboardPO,
  FolderSettingsPO,
  GodmodePO,
  PageEditorPO,
  PageSettingsPO,
  SiteAdminPO,
  SitePO,
  SitesListPO,
  UsersPO,
} from "~e2e/fixtures/po"

interface PageObjects {
  collection: CollectionPO
  dashboard: DashboardPO
  editor: PageEditorPO
  folderSettings: FolderSettingsPO
  godmode: GodmodePO
  linkEditor: CollectionLinkPO
  pageSettings: PageSettingsPO
  site: SitePO
  siteAdmin: SiteAdminPO
  sitesList: SitesListPO
  users: UsersPO
}

/**
 * The `test` every e2e file imports: Playwright's, plus one fixture per page
 * object (`async ({ dashboard }) => …`). Register a new page object here.
 * `LoginPage` is deliberately absent; only the sign-in specs drive the login
 * UI, so they extend this locally.
 *
 * @see https://playwright.dev/docs/test-fixtures
 */
export const test = base.extend<PageObjects>({
  collection: async ({ page }, provide) => {
    await provide(new CollectionPO(page))
  },
  dashboard: async ({ page }, provide) => {
    await provide(new DashboardPO(page))
  },
  editor: async ({ page }, provide) => {
    await provide(new PageEditorPO(page))
  },
  folderSettings: async ({ page }, provide) => {
    await provide(new FolderSettingsPO(page))
  },
  godmode: async ({ page }, provide) => {
    await provide(new GodmodePO(page))
  },
  linkEditor: async ({ page }, provide) => {
    await provide(new CollectionLinkPO(page))
  },
  pageSettings: async ({ page }, provide) => {
    await provide(new PageSettingsPO(page))
  },
  site: async ({ page }, provide) => {
    await provide(new SitePO(page))
  },
  siteAdmin: async ({ page }, provide) => {
    await provide(new SiteAdminPO(page))
  },
  sitesList: async ({ page }, provide) => {
    await provide(new SitesListPO(page))
  },
  users: async ({ page }, provide) => {
    await provide(new UsersPO(page))
  },
})
