import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, userEvent, within } from "storybook/test"
import { meHandlers } from "tests/msw/handlers/me"
import { userHandlers } from "tests/msw/handlers/user"
import UsersPage from "~/pages/sites/[siteId]/users"
import {
  createSingpassEnabledGbParameters,
  createSiteContactsEnabledGbParameters,
} from "~/stories/utils/growthbook"

import { ResetEditUserModalDecorator } from "../decorators"
import { ADMIN_HANDLERS } from "../handlers"

const meta: Meta<typeof UsersPage> = {
  title: "Pages/Site Management/Users Page/Edit User Modal",
  component: UsersPage,
  parameters: {
    getLayout: UsersPage.getLayout,
    growthbook: [createSingpassEnabledGbParameters(true)],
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
  decorators: [ResetEditUserModalDecorator],
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const rootScreen = within(canvasElement.ownerDocument.body)
    const screen = within(canvasElement)

    const actionMenu = await screen.findByRole("button", {
      name: "Options for Government Editor",
    })
    await userEvent.click(actionMenu)

    const editUserButton = await rootScreen.findByText("Edit user")
    await userEvent.click(editUserButton, { pointerEventsCheck: 0 })
  },
}

export const AdminWarningBanner: Story = {
  play: async (context) => {
    const { canvasElement } = context
    await Default.play?.(context)

    const screen = within(canvasElement.ownerDocument.body)

    const AdminRoleButton = await screen.findByRole("button", {
      name: "Admin role",
    })
    await userEvent.click(AdminRoleButton)

    const adminWarningText = await screen.findByText(
      "You are adding a new admin to the website. An admin can make any change to the site content, settings, and users.",
    )
    await expect(adminWarningText).toBeVisible()
  },
}

export const Loading: Story = {
  parameters: {
    msw: {
      handlers: [...ADMIN_HANDLERS, userHandlers.update.loading()],
    },
  },
  play: async (context) => {
    const { canvasElement } = context
    await AdminWarningBanner.play?.(context)

    const screen = within(canvasElement.ownerDocument.body)

    const saveChangesButton = await screen.findByText("Save changes")
    await userEvent.click(saveChangesButton)
  },
}

export const ToastAfterEditingUser: Story = {
  parameters: {
    disableMockDate: true,
    msw: {
      handlers: [...ADMIN_HANDLERS, userHandlers.update.success()],
    },
  },
  play: async (context) => {
    const { canvasElement } = context
    await AdminWarningBanner.play?.(context)

    const screen = within(canvasElement.ownerDocument.body)

    const saveChangesButton = await screen.findByText("Save changes")
    await userEvent.click(saveChangesButton)
  },
}

// The update flow doesn't distinguish Admin from any other role, or check
// whitelist status for any role at all -- "Editor User" (editor@example.com,
// a non-gov.sg email) can be made Admin exactly like the gov.sg "Government
// Editor" case in AdminWarningBanner above. There's no separate whitelist
// query and no disabled state to wait on any more.
export const AdminWarningBannerForNonGovUser: Story = {
  play: async (context) => {
    const { canvasElement } = context
    const rootScreen = within(canvasElement.ownerDocument.body)
    const screen = within(canvasElement)

    const actionMenu = await screen.findByRole("button", {
      name: "Options for Editor User",
    })
    await userEvent.click(actionMenu)

    const editUserButton = await rootScreen.findByText("Edit user")
    await userEvent.click(editUserButton, { pointerEventsCheck: 0 })

    const AdminRoleButton = await rootScreen.findByRole("button", {
      name: "Admin role",
    })
    await expect(AdminRoleButton).not.toBeDisabled()
    await userEvent.click(AdminRoleButton)

    const adminWarningText = await rootScreen.findByText(
      "You are adding a new admin to the website. An admin can make any change to the site content, settings, and users.",
    )
    await expect(adminWarningText).toBeVisible()
  },
}

// Only Admins can be main POCs, so moving one off Admin clears their star
export const MainPocRoleChangeWarning: Story = {
  parameters: {
    growthbook: [
      createSingpassEnabledGbParameters(true),
      createSiteContactsEnabledGbParameters(true),
    ],
    msw: {
      // Overrides come first; MSW uses the first matching handler
      handlers: [
        meHandlers.withContactDetails(),
        userHandlers.list.withContactDetails(),
        ...ADMIN_HANDLERS,
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const rootScreen = within(canvasElement.ownerDocument.body)
    const screen = within(canvasElement)

    await userEvent.click(
      await screen.findByRole("button", { name: "Options for Admin User" }),
    )
    await userEvent.click(await rootScreen.findByText("Edit user"), {
      pointerEventsCheck: 0,
    })
    await userEvent.click(
      await rootScreen.findByRole("button", { name: "Editor role" }),
    )

    await expect(
      await rootScreen.findByText(
        "This user is a main POC. Only Admins can be main POCs, so this change will remove them as one.",
      ),
    ).toBeVisible()
  },
}
