import type { Decorator, Meta, StoryObj } from "@storybook/nextjs-vite"
import { useEffect, useState } from "react"
import { vi } from "vitest"
import { templates } from "~/features/mail/templates"
import * as getBaseUrlModule from "~/utils/getBaseUrl"

import { withArgosModes } from "@isomer/storybook-config"

const OTP_STORY_BASE_URL = "https://studio.isomer.gov.sg"

const withOtpEmailBaseUrl: Decorator = (Story) => {
  const spy = vi
    .spyOn(getBaseUrlModule, "getBaseUrl")
    .mockReturnValue(OTP_STORY_BASE_URL)
  useEffect(() => () => spy.mockRestore(), [spy])
  return <Story />
}

interface OtpEmailPreviewProps {
  otpPrefix: string
  token: string
  expiryMinutes: number
  forceDarkMode?: boolean
  blockImages?: boolean
}

const OtpEmailPreview = ({
  otpPrefix,
  token,
  expiryMinutes,
  forceDarkMode = false,
  blockImages = false,
}: OtpEmailPreviewProps) => {
  const [height, setHeight] = useState(720)
  const { subject, body } = templates.otp({
    recipientEmail: "jane@open.gov.sg",
    otpPrefix,
    token,
    expiryMinutes,
  })

  let html = body
  if (forceDarkMode) {
    html = html.replace("@media (prefers-color-scheme: dark)", "@media all")
  }
  if (blockImages) {
    html = html.replaceAll(/src="[^"]*\/assets\/email\/[^"]*"/g, 'src=""')
  }

  return (
    <div style={{ maxWidth: 680, fontFamily: "Arial, sans-serif" }}>
      <p style={{ margin: "0 0 12px", fontSize: 14 }}>
        <strong>Subject:</strong> {subject}
      </p>
      <iframe
        title="OTP email preview"
        srcDoc={html}
        style={{ width: "100%", height, border: "1px solid #E6E8EE" }}
        onLoad={(e) => {
          const doc = e.currentTarget.contentDocument
          if (doc) setHeight(doc.documentElement.scrollHeight)
        }}
      />
    </div>
  )
}

const meta: Meta<typeof OtpEmailPreview> = {
  title: "Emails/OTP Email",
  component: OtpEmailPreview,
  decorators: [withOtpEmailBaseUrl],
  parameters: {
    layout: "padded",
    argos: withArgosModes(["gsib", "mobile"]),
  },
  args: {
    otpPrefix: "MZS",
    token: "JHDZRB",
    expiryMinutes: 10,
  },
}

export default meta
type Story = StoryObj<typeof OtpEmailPreview>

export const Default: Story = {}

export const DarkMode: Story = {
  args: { forceDarkMode: true },
}

export const ImagesBlocked: Story = {
  args: { blockImages: true },
}
