import { ROLES, roleTag, TEST_EMAILS, type Role } from "~e2e/helpers/auth"
import { ensureUserOnboarded } from "~e2e/helpers/user.factory"
import { test } from "~e2e/test"

const RESTRICTED_GODMODE_PATHS = [
  "/godmode",
  "/godmode/create-site",
  "/godmode/publishing",
  "/godmode/whitelist",
  "/godmode/delete-assets",
] as const

const CORE_ONLY_GODMODE_PATHS = [
  "/godmode/create-site",
  "/godmode/publishing",
  "/godmode/delete-assets",
] as const

const FULL_ACCESS_GODMODE_PATHS = [
  "/godmode/create-site",
  "/godmode/publishing",
  "/godmode/whitelist",
  "/godmode/delete-assets",
] as const

/** Exhaustive over `Role` — adding a ROLES entry fails typecheck until classified. */
const godmodeAccessByRole = {
  core: "full",
  migrator: "whitelist-only",
  editor: "denied",
  publisher: "denied",
  admin: "denied",
  nomember: "denied",
} as const satisfies Record<Role, "full" | "whitelist-only" | "denied">

for (const role of ROLES) {
  const access = godmodeAccessByRole[role]

  if (access === "full") {
    test.describe(role, { tag: roleTag(role) }, () => {
      test.beforeEach(async () => {
        await ensureUserOnboarded(TEST_EMAILS[role])
      })

      test("can access the godmode hub", async ({ godmode }) => {
        // Act
        await godmode.gotoHub()

        // Assert
        await godmode.expectHubLinkVisible("Create a new site")
        await godmode.expectHubLinkVisible("Publishing")
        await godmode.expectHubLinkVisible("Whitelist")
        await godmode.expectHubLinkVisible("Delete assets")
      })

      for (const path of FULL_ACCESS_GODMODE_PATHS) {
        test(`can access ${path}`, async ({ godmode }) => {
          // Act
          await godmode.gotoRoute(path)

          // Assert
          await godmode.expectRouteHeading(path)
        })
      }
    })
  } else if (access === "whitelist-only") {
    test.describe(role, { tag: roleTag(role) }, () => {
      test.beforeEach(async () => {
        await ensureUserOnboarded(TEST_EMAILS[role])
      })

      test("can access the godmode hub with whitelist only", async ({
        godmode,
      }) => {
        // Act
        await godmode.gotoHub()

        // Assert
        await godmode.expectHubLinkVisible("Whitelist")
        await godmode.expectHubLinkHidden("Create a new site")
        await godmode.expectHubLinkHidden("Publishing")
        await godmode.expectHubLinkHidden("Delete assets")
      })

      test("can access the whitelist route", async ({ godmode }) => {
        // Act
        await godmode.gotoWhitelist()

        // Assert
        await godmode.expectRouteHeading("/godmode/whitelist")
      })

      for (const path of CORE_ONLY_GODMODE_PATHS) {
        test(`is redirected away from ${path}`, async ({ godmode }) => {
          // Act / Assert
          await godmode.expectRedirectToDashboard(path)
        })
      }
    })
  } else {
    test.describe(role, { tag: roleTag(role) }, () => {
      test.beforeEach(async () => {
        await ensureUserOnboarded(TEST_EMAILS[role])
      })

      for (const path of RESTRICTED_GODMODE_PATHS) {
        test(`is redirected away from ${path}`, async ({ godmode }) => {
          // Act / Assert
          await godmode.expectRedirectToDashboard(path)
        })
      }
    })
  }
}
