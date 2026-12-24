import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, userEvent, waitFor, within } from "storybook/test"
import { MOCK_TEST_USER_NAME } from "tests/msw/constants"
import { meHandlers } from "tests/msw/handlers/me"
import { pageHandlers } from "tests/msw/handlers/page"
import { resourceHandlers } from "tests/msw/handlers/resource"
import { sitesHandlers } from "tests/msw/handlers/sites"
import { userHandlers } from "tests/msw/handlers/user"
import SitePage from "~/pages/sites/[siteId]"
import { ResetUpdateProfileModalDecorator } from "~/stories/decorators"
import { createSiteContactsEnabledGbParameters } from "~/stories/utils/growthbook"

const COMMON_HANDLERS = {
  me: meHandlers.me(),
  roles: resourceHandlers.getRolesFor.admin(),
  siteName: sitesHandlers.getSiteName.default(),
  rootPage: pageHandlers.getRootPage.default(),
}

const meta: Meta<typeof SitePage> = {
  title: "Pages/Profile Management/Profile Modal",
  component: SitePage,
  parameters: {
    getLayout: SitePage.getLayout,
    msw: {
      handlers: COMMON_HANDLERS,
    },
    nextjs: {
      router: {
        query: {
          siteId: "1",
        },
      },
    },
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  decorators: [ResetUpdateProfileModalDecorator],
  play: async (context) => {
    const screen = within(context.canvasElement)
    const profileMenuButton = await screen.findByRole("button", {
      name: MOCK_TEST_USER_NAME,
    })
    await userEvent.click(profileMenuButton)
    const editProfileButton = await screen.findByText("Edit profile")
    await userEvent.click(editProfileButton, {
      pointerEventsCheck: 0,
    })
  },
}

export const Required: Story = {
  parameters: {
    msw: {
      handlers: {
        ...COMMON_HANDLERS,
        me: meHandlers.notOnboarded(),
      },
    },
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement.ownerDocument.body)
    const modalHeader = await screen.findByText(
      "Welcome to Studio! Tell us about yourself.",
    )

    await waitFor(() => expect(modalHeader).toBeVisible())
    await userEvent.keyboard("{Escape}")
    await waitFor(() => expect(modalHeader).toBeVisible())
  },
}

export const Unfilled: Story = {
  decorators: [ResetUpdateProfileModalDecorator],
  play: async (context) => {
    const { canvasElement } = context
    await Default.play?.(context)

    // Check for name input
    const nameInput = Array.from(
      canvasElement.ownerDocument.querySelectorAll(
        'input[name="name"][required]',
      ),
    )[0]
    if (nameInput) {
      await userEvent.clear(nameInput)
    }

    // Check for phone input
    const phoneInput = Array.from(
      canvasElement.ownerDocument.querySelectorAll(
        'input[name="phone"][required]',
      ),
    )[0]
    if (phoneInput) {
      await userEvent.clear(phoneInput)
    }
  },
}

export const PhoneNumberNot8Digits: Story = {
  decorators: [ResetUpdateProfileModalDecorator],
  play: async (context) => {
    const { canvasElement } = context
    await Default.play?.(context)

    const phoneInput = Array.from(
      canvasElement.ownerDocument.querySelectorAll(
        'input[name="phone"][required]',
      ),
    )[0]
    if (phoneInput) {
      await userEvent.clear(phoneInput)
      await userEvent.type(phoneInput, "6512345678")
    }
  },
}

export const NonSingaporePhone: Story = {
  decorators: [ResetUpdateProfileModalDecorator],
  play: async (context) => {
    const { canvasElement } = context
    await Default.play?.(context)

    const phoneInput = Array.from(
      canvasElement.ownerDocument.querySelectorAll(
        'input[name="phone"][required]',
      ),
    )[0]
    if (phoneInput) {
      await userEvent.clear(phoneInput)
      await userEvent.type(phoneInput, "12345678")
    }
  },
}

export const Loading: Story = {
  decorators: [ResetUpdateProfileModalDecorator],
  parameters: {
    msw: {
      handlers: {
        ...COMMON_HANDLERS,
        updateDetails: userHandlers.updateDetails.loading(),
      },
    },
  },
  play: async (context) => {
    await Default.play?.(context)

    const rootScreen = within(context.canvasElement.ownerDocument.body)
    const saveButton = await rootScreen.findByText("Save changes")
    await userEvent.click(saveButton, {
      pointerEventsCheck: 0,
    })
  },
}

export const Success: Story = {
  decorators: [ResetUpdateProfileModalDecorator],
  parameters: {
    msw: {
      handlers: {
        ...COMMON_HANDLERS,
        updateDetails: userHandlers.updateDetails.success(),
      },
    },
  },
  play: async (context) => {
    await Default.play?.(context)

    const rootScreen = within(context.canvasElement.ownerDocument.body)
    const saveButton = await rootScreen.findByText("Save changes")
    await userEvent.click(saveButton, {
      pointerEventsCheck: 0,
    })
  },
}

const SITE_CONTACTS_HANDLERS = {
  ...COMMON_HANDLERS,
  isIsomerAdmin: userHandlers.isIsomerAdmin.default(),
  hasMainPoc: userHandlers.hasMainPoc.exists(),
}

// B1: with is-site-contacts-enabled on, users without a job function or
// designation cannot dismiss the modal
export const MissingContactDetails: Story = {
  parameters: {
    growthbook: [createSiteContactsEnabledGbParameters(true)],
    msw: {
      handlers: SITE_CONTACTS_HANDLERS,
    },
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement.ownerDocument.body)
    const modalHeader = await screen.findByText(
      "Welcome to Isomer Studio! Tell us more about yourself.",
    )

    await userEvent.keyboard("{Escape}")
    await waitFor(() => expect(modalHeader).toBeVisible())
    await expect(
      screen.getByRole("checkbox", { name: "IT officer" }),
    ).not.toBeChecked()
    await expect(
      screen.getByRole("button", { name: "Start editing" }),
    ).toBeVisible()
  },
}

let confirmedDetails: unknown

// B2: details confirmed a year or more ago are pre-filled and confirmed in
// one click
export const ContactDetailsConfirmationDue: Story = {
  parameters: {
    growthbook: [createSiteContactsEnabledGbParameters(true)],
    msw: {
      handlers: {
        ...SITE_CONTACTS_HANDLERS,
        me: meHandlers.contactDetailsConfirmationDue(),
        updateDetails: userHandlers.updateDetails.success((input) => {
          confirmedDetails = input
        }),
      },
    },
  },
  beforeEach: () => {
    confirmedDetails = undefined
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement.ownerDocument.body)
    const modalHeader = await screen.findByText(
      "Are your details still correct?",
    )
    await expect(
      screen.getByRole("checkbox", { name: "Corp comms officer" }),
    ).toBeChecked()

    await userEvent.click(
      screen.getByRole("button", { name: "Confirm details" }),
    )

    await waitFor(() =>
      expect(confirmedDetails).toEqual(
        expect.objectContaining({
          jobFunctions: ["CorpCommsOfficer"],
          designation: "Senior Manager (Digital Comms)",
        }),
      ),
    )
    await waitFor(() => expect(modalHeader).not.toBeInTheDocument())
  },
}

// A failed Isomer admin check must not force the form on exempt admins
export const IsomerAdminCheckFailed: Story = {
  parameters: {
    growthbook: [createSiteContactsEnabledGbParameters(true)],
    msw: {
      handlers: {
        ...SITE_CONTACTS_HANDLERS,
        isIsomerAdmin: userHandlers.isIsomerAdmin.error(),
      },
    },
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement.ownerDocument.body)
    await screen.findByRole("button", { name: MOCK_TEST_USER_NAME })

    await expect(
      screen.findByText(
        "Welcome to Isomer Studio! Tell us more about yourself.",
        undefined,
        { timeout: 1000 },
      ),
    ).rejects.toThrow()
  },
}
