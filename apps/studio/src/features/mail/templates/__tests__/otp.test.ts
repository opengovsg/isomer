import { ISOMER_SUPPORT_EMAIL } from "~/constants/misc"
import { getBaseUrl } from "~/utils/getBaseUrl"

import { renderOtpEmailSubject } from "../otp"
import { templates } from "../templates"

const mockEnv = vi.hoisted(() => ({
  NEXT_PUBLIC_APP_ENV: "production" as string | undefined,
}))

vi.mock("~/env.mjs", () => ({ env: mockEnv }))

beforeEach(() => {
  mockEnv.NEXT_PUBLIC_APP_ENV = "production"
})

describe("otpTemplate", () => {
  const mockData = {
    recipientEmail: "test@example.com",
    otpPrefix: "MZS",
    token: "JHDZRB",
    expiryMinutes: 10,
  }

  it("uses the subject without the token", () => {
    // Arrange / Act
    const { subject } = templates.otp(mockData)

    // Assert
    expect(subject).toBe("Your Isomer Studio OTP")
    expect(subject).not.toContain(mockData.token)
  })

  it("shows the prefix and the code in separate cells", () => {
    // Arrange / Act
    const { body } = templates.otp(mockData)

    // Assert
    expect(body).toContain(`>MZS&nbsp;&ndash;</td>`)
    expect(body).toMatch(/class="code-box"[^>]*>JHDZRB<\/td>/)
    expect(body).not.toContain("MZS-JHDZRB")
  })

  it("shows the expiry, the anti-phishing callout and the support contact", () => {
    // Arrange / Act
    const { body } = templates.otp(mockData)

    // Assert
    expect(body).toContain("expires in <b>10 minutes</b>")
    expect(body).toContain("The Isomer team will never ask for it.")
    expect(body).toContain(ISOMER_SUPPORT_EMAIL)
    expect(body).toContain(
      "This is an auto-generated message. Please do not reply to this email.",
    )
  })

  it("links to the sending deployment with the host as the link text", () => {
    // Arrange
    const { body } = templates.otp(mockData)

    // Act
    const url = new URL(getBaseUrl())

    // Assert
    expect(body).toMatch(
      new RegExp(
        `<a href="${RegExp.escape(url.origin)}"[^>]*>${RegExp.escape(url.host)}</a>`,
      ),
    )
  })

  it("puts the reference and expiry in the preview text", () => {
    // Arrange / Act
    const { body } = templates.otp(mockData)

    // Assert
    expect(body).toContain("Reference MZS &middot; expires in 10 minutes")
  })

  it("has no greeting or sign-off", () => {
    // Arrange / Act
    const { body } = templates.otp(mockData)

    // Assert
    expect(body).not.toContain("Hi test@example.com")
    expect(body).not.toContain("Isomer team</p>")
  })

  it("escapes the template arguments", () => {
    // Arrange / Act
    const { body } = templates.otp({ ...mockData, otpPrefix: "<b>" })

    // Assert
    expect(body).toContain("&lt;b&gt;&nbsp;&ndash;")
  })
})

describe("renderOtpEmailSubject", () => {
  it("has no environment label in production and when unset", () => {
    // Assert
    expect(renderOtpEmailSubject()).toBe("Your Isomer Studio OTP")

    // Arrange / Act
    mockEnv.NEXT_PUBLIC_APP_ENV = undefined

    // Assert
    expect(renderOtpEmailSubject()).toBe("Your Isomer Studio OTP")
  })

  it("brackets and capitalises non-production environments", () => {
    // Arrange / Act
    mockEnv.NEXT_PUBLIC_APP_ENV = "staging"

    // Assert
    expect(renderOtpEmailSubject()).toBe("Your Isomer Studio (Staging) OTP")

    // Arrange / Act
    mockEnv.NEXT_PUBLIC_APP_ENV = "development"

    // Assert
    expect(renderOtpEmailSubject()).toBe("Your Isomer Studio (Development) OTP")
  })
})
