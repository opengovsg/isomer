import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, userEvent, within } from "storybook/test"
import { meHandlers } from "tests/msw/handlers/me"
import { userHandlers } from "tests/msw/handlers/user"
import UsersPage from "~/pages/sites/[siteId]/users"
import { ResetRemoveUserModalDecorator } from "~/stories/decorators"
import {
  createSingpassEnabledGbParameters,
  createSiteContactsEnabledGbParameters,
} from "~/stories/utils/growthbook"

import { ADMIN_HANDLERS } from "../handlers"

const SHARED_HANDLERS = [
  ...ADMIN_HANDLERS,
  userHandlers.list.removeUserModal(),
  userHandlers.getUser.default(),
]

const meta: Meta<typeof UsersPage> = {
  title: "Pages/Site Management/Users Page/Remove User Modal",
  component: UsersPage,
  parameters: {
    getLayout: UsersPage.getLayout,
    growthbook: [createSingpassEnabledGbParameters(true)],
    msw: {
      handlers: SHARED_HANDLERS,
    },
    nextjs: {
      router: {
        query: {
          siteId: "1",
        },
      },
    },
  },
  decorators: [ResetRemoveUserModalDecorator],
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  parameters: {
    msw: {
      handlers: SHARED_HANDLERS,
    },
  },
  play: async ({ canvasElement }) => {
    const rootScreen = within(canvasElement.ownerDocument.body)
    const screen = within(canvasElement)

    const actionMenu = await screen.findByRole("button", {
      name: "Options for Admin User",
    })
    await userEvent.click(actionMenu)

    const removeUserButton = await rootScreen.findByText("Remove user access")
    await userEvent.click(removeUserButton, {
      pointerEventsCheck: 0,
    })
  },
}

export const Loading: Story = {
  parameters: {
    msw: {
      handlers: [...SHARED_HANDLERS, userHandlers.delete.loading()],
    },
  },
  play: async (context) => {
    await Default.play?.(context)

    const rootScreen = within(context.canvasElement.ownerDocument.body)
    const removeUserButton = await rootScreen.findByText("Remove user")
    await userEvent.click(removeUserButton, {
      pointerEventsCheck: 0,
    })
  },
}

export const Success: Story = {
  parameters: {
    msw: {
      handlers: [...SHARED_HANDLERS, userHandlers.delete.success()],
    },
  },
  play: async (context) => {
    await Default.play?.(context)

    const rootScreen = within(context.canvasElement.ownerDocument.body)
    const removeUserButton = await rootScreen.findByText("Remove user")
    await userEvent.click(removeUserButton, {
      pointerEventsCheck: 0,
    })
  },
}

// Removing a main POC may leave the site without one
export const MainPoc: Story = {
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
        ...SHARED_HANDLERS,
      ],
    },
  },
  play: async (context) => {
    await Default.play?.(context)

    const rootScreen = within(context.canvasElement.ownerDocument.body)
    await expect(
      await rootScreen.findByText(
        "This user is a main POC. After removing them, check that the site still has a main POC.",
      ),
    ).toBeVisible()
  },
}
