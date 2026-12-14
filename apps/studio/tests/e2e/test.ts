import { test as base } from "@playwright/test"
import { CollectionLinkPO } from "~e2e/collection/collection-link.po"
import { CollectionPO } from "~e2e/collection/collection.po"
import { FolderSettingsPO } from "~e2e/folder/folder-settings.po"
import { GodmodePO } from "~e2e/godmode/godmode.po"
import { DashboardPO } from "~e2e/helpers/dashboard.po"
import { PageEditorPO } from "~e2e/helpers/page-editor.po"
import { PageSettingsPO } from "~e2e/page/page-settings.po"
import { NotFoundPO } from "~e2e/public/not-found.po"
import { SiteAdminPO } from "~e2e/site/site-admin.po"
import { SitePO } from "~e2e/site/site-settings.po"
import { SitesListPO } from "~e2e/site/sites-list.po"
import { UsersPO } from "~e2e/user/users.po"

interface PageObjects {
  collection: CollectionPO
  dashboard: DashboardPO
  editor: PageEditorPO
  folderSettings: FolderSettingsPO
  godmode: GodmodePO
  linkEditor: CollectionLinkPO
  notFound: NotFoundPO
  pageSettings: PageSettingsPO
  site: SitePO
  siteAdmin: SiteAdminPO
  sitesList: SitesListPO
  users: UsersPO
}

/**
 * The `test` every e2e file imports: Playwright's, plus one fixture per page
 * object (`async ({ dashboard }) => …`). Register a new page object here.
 * `SignInPO` is deliberately absent; only the `auth/` specs drive the login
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
  notFound: async ({ page }, provide) => {
    await provide(new NotFoundPO(page))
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
