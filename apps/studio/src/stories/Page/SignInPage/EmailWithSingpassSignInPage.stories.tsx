import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { expect, userEvent, within } from "storybook/test"
import { authEmailHandlers } from "tests/msw/handlers/auth/email"
import { meHandlers } from "tests/msw/handlers/me"
import SignInPage from "~/pages/sign-in"
import { createSingpassEnabledGbParameters } from "~/stories/utils/growthbook"

import { withArgosModes } from "@isomer/storybook-config"

const VALID_AUTH_EMAIL = "test@example.gov.sg"

const meta: Meta<typeof SignInPage> = {
  title: "Pages/Sign In Page/Email with Singpass Sign In Page",
  component: SignInPage,
  parameters: {
    loginState: false,
    argos: withArgosModes(["gsib", "mobile"]),
    growthbook: [createSingpassEnabledGbParameters(true)],
    msw: {
      handlers: [
        meHandlers.unauthorized(),
        authEmailHandlers.login({
          email: VALID_AUTH_EMAIL,
          otpPrefix: "TST",
        }),
        authEmailHandlers.verifyOtp.default(),
      ],
    },
  },
}

export default meta
type Story = StoryObj<typeof SignInPage>

export const Default: Story = {}

export const InputValidation: Story = {
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement)

    await step("Enter invalid email address", async () => {
      await userEvent.type(await canvas.findByLabelText(/email/i), "test")
    })

    await step("Attempt log in", async () => {
      const submitBtn = await canvas.findByText(/send/i)
      await expect(submitBtn).toBeDisabled()
    })
  },
}

export const VerifyOTP: Story = {
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement)

    await step("Enter valid email address", async () => {
      await userEvent.type(
        await canvas.findByLabelText(/email/i),
        VALID_AUTH_EMAIL,
      )
    })

    await step("Attempt log in", async () => {
      await userEvent.click(await canvas.findByText(/send/i))
      const expectedLabel = await canvas.findByText(/sent an OTP to/i)
      const otpSubmitBtn = await canvas.findByText(/sign in/i)
      await expect(expectedLabel).toBeInTheDocument()
      await expect(otpSubmitBtn).toBeDisabled()
    })
  },
}

// With email OTP disabled the server texts the OTP and returns the masked number
export const VerifySmsOTP: Story = {
  parameters: {
    msw: {
      handlers: [
        meHandlers.unauthorized(),
        authEmailHandlers.login({
          email: VALID_AUTH_EMAIL,
          otpPrefix: "TST",
          maskedPhone: "******41",
        }),
        authEmailHandlers.verifyOtp.default(),
      ],
    },
  },
  play: async ({ canvasElement, step }) => {
    const canvas = within(canvasElement)

    await step("Enter valid email address", async () => {
      await userEvent.type(
        await canvas.findByLabelText(/email/i),
        VALID_AUTH_EMAIL,
      )
    })

    await step("Attempt log in", async () => {
      await userEvent.click(await canvas.findByText(/send/i))
      await expect(
        await canvas.findByText(
          "We’ve sent an OTP to your registered phone number ******41.",
        ),
      ).toBeInTheDocument()
    })
  },
}
