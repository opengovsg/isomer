import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, userEvent, waitFor, within } from "storybook/test"
import { MOCK_TEST_USER_NAME } from "tests/msw/constants"
import { meHandlers } from "tests/msw/handlers/me"
import { pageHandlers } from "tests/msw/handlers/page"
import { resourceHandlers } from "tests/msw/handlers/resource"
import { sitesHandlers } from "tests/msw/handlers/sites"
import { userHandlers } from "tests/msw/handlers/user"
import { OTP_SEND_FAILED_ERROR_MESSAGE } from "~/constants/customErrorMessage"
import SitePage from "~/pages/sites/[siteId]"
import { ResetUpdateProfileModalDecorator } from "~/stories/decorators"
import { createSingpassEnabledGbParameters } from "~/stories/utils/growthbook"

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

const getPhoneInput = (canvasElement: HTMLElement) =>
  canvasElement.ownerDocument.querySelector<HTMLInputElement>(
    'input[name="phone"]',
  )

export const InvalidPhone: Story = {
  decorators: [ResetUpdateProfileModalDecorator],
  play: async (context) => {
    await Default.play?.(context)

    const phoneInput = getPhoneInput(context.canvasElement)
    if (phoneInput) {
      await userEvent.clear(phoneInput)
      await userEvent.type(phoneInput, "123")
    }
  },
}

// Changing the number reveals "Send OTP"; sending it reveals the OTP field
export const OtpSent: Story = {
  decorators: [ResetUpdateProfileModalDecorator],
  parameters: {
    msw: {
      handlers: {
        ...COMMON_HANDLERS,
        sendPhoneOtp: userHandlers.sendPhoneOtp.success(),
      },
    },
  },
  play: async (context) => {
    await Default.play?.(context)

    const rootScreen = within(context.canvasElement.ownerDocument.body)
    const phoneInput = getPhoneInput(context.canvasElement)
    if (phoneInput) {
      await userEvent.clear(phoneInput)
      await userEvent.type(phoneInput, "98765441")
    }
    await userEvent.click(await rootScreen.findByText("Send OTP"), {
      pointerEventsCheck: 0,
    })
    await expect(
      await rootScreen.findByText("Enter the OTP sent to ******41"),
    ).toBeVisible()
  },
}

export const RetryAfterSendFailure: Story = {
  decorators: [ResetUpdateProfileModalDecorator],
  parameters: {
    msw: {
      handlers: {
        ...COMMON_HANDLERS,
        sendPhoneOtp: userHandlers.sendPhoneOtp.failsThenSucceeds(),
      },
    },
  },
  play: async (context) => {
    await Default.play?.(context)

    const rootScreen = within(context.canvasElement.ownerDocument.body)
    const phoneInput = getPhoneInput(context.canvasElement)
    if (phoneInput) {
      await userEvent.clear(phoneInput)
      await userEvent.type(phoneInput, "98765441")
    }
    const sendOtpButton = await rootScreen.findByText("Send OTP")
    await userEvent.click(sendOtpButton, { pointerEventsCheck: 0 })
    // The mocked round-trip can outlast findByText's 1s default
    await expect(
      await rootScreen.findByText(OTP_SEND_FAILED_ERROR_MESSAGE, undefined, {
        timeout: 5000,
      }),
    ).toBeVisible()

    await waitFor(() => expect(sendOtpButton.closest("button")).toBeEnabled())
    await userEvent.click(sendOtpButton, { pointerEventsCheck: 0 })
    await expect(
      await rootScreen.findByText("Enter the OTP sent to ******41", undefined, {
        timeout: 5000,
      }),
    ).toBeVisible()
  },
}

export const PhoneLockedWithoutSingpass: Story = {
  decorators: [ResetUpdateProfileModalDecorator],
  parameters: {
    growthbook: [createSingpassEnabledGbParameters(false)],
  },
  play: async (context) => {
    await Default.play?.(context)

    await expect(getPhoneInput(context.canvasElement)).toBeDisabled()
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
    await userEvent.type(
      await rootScreen.findByLabelText(/Your full name/),
      " Jr",
    )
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
    await userEvent.type(
      await rootScreen.findByLabelText(/Your full name/),
      " Jr",
    )
    const saveButton = await rootScreen.findByText("Save changes")
    await userEvent.click(saveButton, {
      pointerEventsCheck: 0,
    })
  },
}
