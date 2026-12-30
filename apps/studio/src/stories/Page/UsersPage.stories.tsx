import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, userEvent, waitFor, within } from "storybook/test"
import { meHandlers } from "tests/msw/handlers/me"
import { resourceHandlers } from "tests/msw/handlers/resource"
import { sitesHandlers } from "tests/msw/handlers/sites"
import { userHandlers } from "tests/msw/handlers/user"
import UsersPage from "~/pages/sites/[siteId]/users"
import {
  createAuditLogEnabledGbParameters,
  createSingpassEnabledGbParameters,
  createSiteContactsEnabledGbParameters,
} from "~/stories/utils/growthbook"

import { ADMIN_HANDLERS } from "../handlers"

const meta: Meta<typeof UsersPage> = {
  title: "Pages/Site Management/Users Page",
  component: UsersPage,
  parameters: {
    getLayout: UsersPage.getLayout,
    msw: {
      handlers: ADMIN_HANDLERS,
    },
    nextjs: {
      router: {
        query: {
          siteId: "1",
        },
      },
    },
  },
  decorators: [],
}

export default meta
type Story = StoryObj<typeof meta>

export const Admin: Story = {
  parameters: {
    msw: {
      handlers: [
        ...ADMIN_HANDLERS,
        resourceHandlers.getRolesFor.admin(),
        userHandlers.list.users(),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    // Anchor on the table having rendered before asserting the absence.
    await screen.findByText("Government Editor")
    await expect(
      screen.queryByRole("columnheader", { name: "Phone" }),
    ).toBeNull()
  },
}

// Sorting by role lists Admins first, then Editors, then Publishers, each by
// email.
export const AdminSortByRole: Story = {
  parameters: {
    msw: {
      // The override must come before the `ADMIN_HANDLERS` spread: MSW uses
      // the first matching handler
      handlers: [userHandlers.list.sortable(), ...ADMIN_HANDLERS],
    },
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    const expectRowOrder = (emails: string[]) =>
      waitFor(() =>
        expect(
          screen
            .getAllByRole("row")
            .slice(1)
            .map((row) => within(row).getByText(/@example\.com$/).textContent),
        ).toEqual(emails),
      )

    await expectRowOrder([
      "alice@example.com",
      "bob@example.com",
      "carol@example.com",
      "dana@example.com",
    ])

    await userEvent.click(screen.getByRole("button", { name: "Email" }))
    await userEvent.click(
      await within(canvasElement.ownerDocument.body).findByRole("menuitem", {
        name: "Role",
      }),
    )

    await expectRowOrder([
      "carol@example.com",
      "dana@example.com",
      "bob@example.com",
      "alice@example.com",
    ])
    await expect(screen.getByRole("button", { name: "Role" })).toBeVisible()
  },
}

export const Publisher: Story = {
  parameters: {
    msw: {
      // The role override must come before the `ADMIN_HANDLERS` spread: MSW
      // resolves the *first* matching handler in the array, and ADMIN_HANDLERS
      // already registers its own `getRolesFor` (Admin) handler.
      handlers: [
        resourceHandlers.getRolesFor.publisher(),
        ...ADMIN_HANDLERS,
        userHandlers.list.users(),
      ],
    },
  },
}

export const Editor: Story = {
  parameters: {
    msw: {
      // See the ordering note on the Publisher story above.
      handlers: [
        resourceHandlers.getRolesFor.editor(),
        ...ADMIN_HANDLERS,
        userHandlers.list.users(),
      ],
    },
  },
}

export const ExpandedMenu: Story = {
  parameters: {
    msw: {
      handlers: [
        ...ADMIN_HANDLERS,
        resourceHandlers.getRolesFor.admin(),
        userHandlers.list.users(),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    const actionMenu = await screen.findByRole("button", {
      name: "Options for Admin User",
    })
    await userEvent.click(actionMenu)
  },
}

// Core Isomer admins additionally see each collaborator's phone number
export const CoreIsomerAdmin: Story = {
  parameters: {
    msw: {
      // Must precede ADMIN_HANDLERS' isIsomerAdmin.default() and
      // list.users(), since MSW uses the first matching handler
      handlers: [
        userHandlers.isIsomerAdmin.admin(),
        userHandlers.list.usersWithPhone(),
        ...ADMIN_HANDLERS,
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(await screen.findByText("91234567")).toBeVisible()
  },
}

export const IsomerAdminsTab: Story = {
  parameters: {
    msw: {
      handlers: [
        ...ADMIN_HANDLERS,
        resourceHandlers.getRolesFor.admin(),
        userHandlers.list.isomerAdmins(),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    const isomerAdminsTab = await screen.findByText("Isomer admins")
    await userEvent.click(isomerAdminsTab)
  },
}

export const NoUsers: Story = {
  parameters: {
    msw: {
      handlers: [
        meHandlers.me(),
        resourceHandlers.getRolesFor.admin(),
        sitesHandlers.getSiteName.default(),
        userHandlers.list.noUsers(),
        userHandlers.count.noUsers(),
      ],
    },
  },
}

// With the is-audit-log-enabled flag on, an admin also sees the "Export
// access logs" button beside "Add new user". The other stories leave the flag
// off (its default), so they double as coverage for the hidden state.
export const AdminWithAuditLogExport: Story = {
  parameters: {
    growthbook: [createAuditLogEnabledGbParameters(true)],
    msw: {
      handlers: [
        ...ADMIN_HANDLERS,
        resourceHandlers.getRolesFor.admin(),
        userHandlers.list.users(),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(
      await screen.findByRole("button", { name: "Export user access" }),
    ).toBeEnabled()
  },
}

// Exporting access logs is admin-only: even with the flag on, editors never
// see the button at all.
export const EditorWithAuditLogExport: Story = {
  parameters: {
    growthbook: [createAuditLogEnabledGbParameters(true)],
    msw: {
      // See the ordering note on the Publisher story above — without this,
      // ADMIN_HANDLERS' own Admin role handler wins and the button (wrongly)
      // shows.
      handlers: [
        resourceHandlers.getRolesFor.editor(),
        ...ADMIN_HANDLERS,
        userHandlers.list.users(),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    // Anchor on the page having rendered before asserting the absence.
    await screen.findByRole("button", { name: "Add new user" })
    await expect(
      screen.queryByRole("button", { name: "Export user access" }),
    ).toBeNull()
  },
}

let mainPocInput: unknown

// With is-site-contacts-enabled on, admins see job functions, designations and
// main POC stars they can toggle on every row.
export const AdminWithSiteContacts: Story = {
  parameters: {
    growthbook: [createSiteContactsEnabledGbParameters(true)],
    msw: {
      // Overrides come first; MSW uses the first matching handler
      handlers: [
        meHandlers.withContactDetails(),
        userHandlers.list.withContactDetails(),
        ...ADMIN_HANDLERS,
        userHandlers.setMainPoc.success((input) => {
          mainPocInput = input
        }),
      ],
    },
  },
  beforeEach: () => {
    mainPocInput = undefined
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(
      await screen.findByRole("button", {
        name: "Mark Admin User as a main point of contact",
      }),
    ).toHaveAttribute("aria-pressed", "true")
    await expect(
      screen.getByRole("button", {
        name: "Mark IT Admin User as a main point of contact",
      }),
    ).toHaveAttribute("aria-pressed", "false")
    await expect(
      screen.getByRole("button", {
        name: "Mark Publisher User as a main point of contact",
      }),
    ).toHaveAttribute("aria-pressed", "false")
    await expect(screen.getByText("Vendor")).toBeVisible()
    await expect(screen.getByRole("tab", { name: /Site users/ })).toBeVisible()

    await userEvent.click(
      screen.getByRole("button", {
        name: "Mark IT Admin User as a main point of contact",
      }),
    )

    await waitFor(() =>
      expect(mainPocInput).toEqual({ siteId: 1, userId: "2", isMainPoc: true }),
    )
    await within(canvasElement.ownerDocument.body).findByText(
      "IT Admin User is now a main POC",
    )
  },
}

// Like other user changes, stars are locked during a Singpass outage.
export const AdminWithSiteContactsSingpassDisabled: Story = {
  parameters: {
    growthbook: [
      createSiteContactsEnabledGbParameters(true),
      createSingpassEnabledGbParameters(false),
    ],
    msw: {
      handlers: [
        meHandlers.withContactDetails(),
        userHandlers.list.withContactDetails(),
        ...ADMIN_HANDLERS,
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(
      await screen.findByRole("button", {
        name: "Mark Admin User as a main point of contact",
      }),
    ).toBeDisabled()
  },
}

// Editors and Publishers only see filled stars, and cannot change them.
export const EditorWithSiteContacts: Story = {
  parameters: {
    growthbook: [createSiteContactsEnabledGbParameters(true)],
    msw: {
      handlers: [
        resourceHandlers.getRolesFor.editor(),
        meHandlers.withContactDetails(),
        userHandlers.list.withContactDetails(),
        ...ADMIN_HANDLERS,
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await screen.findByRole("img", {
      name: "Admin User is a main point of contact",
    })
    await expect(
      screen.queryByRole("button", { name: /as a main point of contact/ }),
    ).toBeNull()
  },
}
