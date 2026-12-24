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
    expect(body).toMatch(/<td style="[^"]*">JHDZRB<\/td>/)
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

// Postman sanitises the body before sending. It drops any tag, attribute or
// CSS property that is not on its allowlist, and keeps the text inside a
// dropped tag. These lists mirror `XSS_EMAIL_OPTION` in opengovsg/postmangovsg
// (shared/src/templating/xss-options.ts) and the `cssfilter` defaults, limited
// to what the Studio emails use. Add to them only after checking the source.
const POSTMAN_ALLOWED_ATTRIBUTES: Record<string, string[]> = {
  a: ["href", "title", "target", "style"],
  b: ["style"],
  div: [],
  h1: ["style"],
  img: ["src", "alt", "title", "width", "height", "style"],
  p: ["style"],
  span: ["style"],
  table: ["style"],
  td: ["colspan", "rowspan", "style"],
  tr: ["style"],
}

const POSTMAN_ALLOWED_CSS = [
  "background-color",
  "border",
  "border-collapse",
  "border-radius",
  "border-spacing",
  "border-top",
  "color",
  "display",
  "font",
  "font-family",
  "font-size",
  "font-weight",
  "height",
  "letter-spacing",
  "margin",
  "max-height",
  "max-width",
  "padding",
  "text-decoration",
  "white-space",
  "width",
]

const findDroppedByPostman = (html: string): string[] => {
  const dropped: string[] = []
  if (html.includes("<!")) dropped.push("comment or doctype")

  for (const [, tag = "", rawAttributes = ""] of html.matchAll(
    /<([a-z][a-z0-9]*)((?:\s+[a-z-]+="[^"]*")*)\s*\/?>/g,
  )) {
    const allowedAttributes = POSTMAN_ALLOWED_ATTRIBUTES[tag]
    if (!allowedAttributes) {
      dropped.push(`<${tag}>`)
      continue
    }

    for (const [, name = "", value = ""] of rawAttributes.matchAll(
      /([a-z-]+)="([^"]*)"/g,
    )) {
      if (!allowedAttributes.includes(name)) {
        dropped.push(`<${tag} ${name}>`)
        continue
      }
      if (name !== "style") continue

      for (const declaration of value.split(";")) {
        const property = declaration.split(":")[0]?.trim()
        if (property && !POSTMAN_ALLOWED_CSS.includes(property)) {
          dropped.push(`<${tag}> ${property}`)
        }
      }
    }
  }

  return dropped
}

describe("otpTemplate through Postman", () => {
  const { body } = templates.otp({
    recipientEmail: "test@example.com",
    otpPrefix: "MZS",
    token: "JHDZRB",
    expiryMinutes: 10,
  })

  it("flags what Postman would drop", () => {
    expect(
      findDroppedByPostman(
        `<style>p { color: red; }</style><div style="display: none;">x</div><p class="a" style="line-height: 2; color: red;">y</p>`,
      ),
    ).toEqual(["<style>", "<div style>", "<p class>", "<p> line-height"])
  })

  it("uses only tags, attributes and styles that Postman keeps", () => {
    expect(findDroppedByPostman(body)).toEqual([])
  })

  it("accounts for every tag in the body", () => {
    // Guards the check above: a tag it cannot parse would otherwise be skipped
    const openingTags = body.match(/<[a-z]/g) ?? []
    const parsedTags =
      body.match(/<[a-z][a-z0-9]*(?:\s+[a-z-]+="[^"]*")*\s*\/?>/g) ?? []

    expect(parsedTags).toHaveLength(openingTags.length)
  })

  // Classic Outlook (GSIB) turns a table's margin into space inside its cells
  it("puts no spacing margin on tables", () => {
    const tableMargins = [
      ...body.matchAll(/<table style="[^"]*margin: ([^;]*);/g),
    ]

    // Only the card's centring margin is allowed
    expect(tableMargins.map(([, margin]) => margin)).toEqual(["0 auto"])
  })

  // Classic Outlook shows an image even when it is styled `display: none`
  it("has a single logo image", () => {
    expect(body.match(/<img /g)).toHaveLength(1)
  })

  it("keeps the preview text hidden", () => {
    expect(body).toMatch(/^<span style="display: none;[^"]*">Reference MZS/)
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
