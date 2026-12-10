import { ISOMER_SUPPORT_EMAIL, ISOMER_SUPPORT_LINK } from "~/constants/misc"
import { env } from "~/env.mjs"
import { getBaseUrl } from "~/utils/getBaseUrl"

import type { OtpEmailTemplateData } from "./types"
import { escapeHtml } from "../utils"

// Classic Outlook for Windows uses a limited HTML engine, so this uses tables,
// inline styles and `bgcolor` instead of modern CSS.

const COLORS = {
  pageBackground: "#EEF2FB",
  cardBackground: "#FFFFFF",
  cardBorder: "#DCE3F3",
  text: "#1F2430",
  mutedText: "#6B7280",
  divider: "#E6E8EE",
  link: "#2B5FCE",
  codeBackground: "#EEF3FC",
  codeBorder: "#C9D6F5",
  codeText: "#1B3A80",
  calloutBackground: "#F3F4F6",
  calloutBorder: "#D1D5DB",
} as const

const FONT_FAMILY = "Arial, Helvetica, sans-serif"

const LOGO_WIDTH = 113
const LOGO_HEIGHT = 32

const getAssetUrl = (path: string) => new URL(path, getBaseUrl()).toString()

const getEnvironmentLabel = () => {
  const appEnv = env.NEXT_PUBLIC_APP_ENV
  if (!appEnv || appEnv === "production") return ""
  return ` (${appEnv.charAt(0).toUpperCase()}${appEnv.slice(1)})`
}

export const renderOtpEmailSubject = () =>
  `Your Isomer Studio${getEnvironmentLabel()} OTP`

const renderBaseUrlHostLink = () => {
  const url = new URL(getBaseUrl())
  return `<a href="${escapeHtml(url.origin)}" target="_blank" style="color: ${COLORS.link}; text-decoration: underline; font-weight: bold;">${escapeHtml(url.host)}</a>`
}

const renderParagraph = (html: string) =>
  `<p style="margin: 0 0 24px; font-family: ${FONT_FAMILY}; font-size: 15px; line-height: 24px; color: ${COLORS.text};">${html}</p>`

const renderHeading = (text: string) =>
  `<h1 style="margin: 0 0 24px; font-family: ${FONT_FAMILY}; font-size: 22px; line-height: 30px; font-weight: bold; color: ${COLORS.text};">${text}</h1>`

const renderLink = (href: string, text: string) =>
  `<a href="${href}" style="color: ${COLORS.link}; text-decoration: underline;">${text}</a>`

const renderCodeBox = ({
  code,
  prefix,
}: {
  code: string
  prefix?: string
}) => `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin: 0 0 32px; border-collapse: separate;">
  <tr>
    ${
      prefix
        ? `<td class="code-prefix" valign="middle" style="padding: 0 12px 0 0; font-family: ${FONT_FAMILY}; font-size: 18px; line-height: 24px; color: ${COLORS.mutedText}; white-space: nowrap;">${prefix}&nbsp;&ndash;</td>`
        : ""
    }
    <td class="code-box" valign="middle" bgcolor="${COLORS.codeBackground}" style="background-color: ${COLORS.codeBackground}; border: 1px solid ${COLORS.codeBorder}; border-radius: 6px; padding: 12px 16px 12px 20px; font-family: ${FONT_FAMILY}; font-size: 28px; line-height: 36px; font-weight: bold; letter-spacing: 4px; color: ${COLORS.codeText}; white-space: nowrap;">${code}</td>
  </tr>
</table>`

const renderCallout = (html: string) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 0 0 24px; border-collapse: separate;">
  <tr>
    <td class="callout" bgcolor="${COLORS.calloutBackground}" style="background-color: ${COLORS.calloutBackground}; border: 1.5px solid ${COLORS.calloutBorder}; border-radius: 8px; padding: 16px 20px; font-family: ${FONT_FAMILY}; font-size: 15px; line-height: 24px; color: ${COLORS.text};">${html}</td>
  </tr>
</table>`

// Outlook.com and the Outlook apps mark dark mode on the root with `[data-ogsc]`.
const EMAIL_STYLES = `
  .logo-dark { display: none; }
  @media (max-width: 480px) {
    .page-cell { padding: 24px 8px !important; }
    .card-body { padding: 24px 20px !important; }
    .card .code-prefix { padding-right: 8px !important; font-size: 16px !important; }
    .card .code-box { padding: 10px 12px 10px 14px !important; font-size: 24px !important; line-height: 32px !important; letter-spacing: 2px !important; }
  }
  @media (prefers-color-scheme: dark) {
    body, .page { background-color: #1A2233 !important; }
    .card { background-color: #202124 !important; border-color: #34415E !important; }
    .card h1, .card p, .card td { color: #E3E3E3 !important; }
    .card a { color: #8AB4F8 !important; }
    .card .code-prefix { color: #9AA0A6 !important; }
    .card .code-box { background-color: #1E2A44 !important; border-color: #3A4E7A !important; color: #C9D8FF !important; }
    .card .callout { background-color: #2A2B2E !important; border-color: #4A4C50 !important; }
    .card .footer { border-top-color: #3C4043 !important; color: #9AA0A6 !important; }
    .logo-light { display: none !important; }
    .logo-dark { display: block !important; max-height: none !important; }
  }
  [data-ogsc] .logo-light { display: none !important; }
  [data-ogsc] .logo-dark { display: block !important; max-height: none !important; }
`

const renderLogo = () => {
  const img = (className: string, src: string, extraStyle = "") =>
    `<img class="${className}" src="${escapeHtml(getAssetUrl(src))}" width="${LOGO_WIDTH}" height="${LOGO_HEIGHT}" alt="Isomer" style="display: block; width: ${LOGO_WIDTH}px; height: ${LOGO_HEIGHT}px; border: 0; outline: none; text-decoration: none; font-family: ${FONT_FAMILY}; font-size: 22px; font-weight: bold; color: ${COLORS.text};${extraStyle}" />`

  return `${img("logo-light", "/assets/email/isomer-logo-email.png")}
<!--[if !mso]><!-->${img("logo-dark", "/assets/email/isomer-logo-email-dark.png", " display: none; max-height: 0; overflow: hidden;")}<!--<![endif]-->`
}

// `&#847;&zwnj;` padding stops clients from pulling body text into the preview snippet.
const renderPreheader = (text: string) =>
  `<div style="display: none; max-height: 0; overflow: hidden; mso-hide: all; font-size: 1px; line-height: 1px; color: ${COLORS.pageBackground};">${text}${"&#847;&zwnj;&nbsp;".repeat(40)}</div>`

const FOOTER_TEXT =
  "This is an auto-generated message. Please do not reply to this email."

const renderEmailLayout = ({
  preheader,
  content,
}: {
  preheader: string
  content: string
}) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="color-scheme" content="light dark" />
<meta name="supported-color-schemes" content="light dark" />
<style>${EMAIL_STYLES}</style>
</head>
<body style="margin: 0; padding: 0; background-color: ${COLORS.pageBackground};">
${renderPreheader(preheader)}
<table class="page" role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${COLORS.pageBackground}" style="background-color: ${COLORS.pageBackground};">
  <tr>
    <td class="page-cell" align="center" style="padding: 32px 16px;">
      <!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
      <table class="card" role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${COLORS.cardBackground}" style="max-width: 600px; background-color: ${COLORS.cardBackground}; border: 1px solid ${COLORS.cardBorder}; border-radius: 8px;">
        <tr>
          <td class="card-body" style="padding: 40px;">
            <div style="margin: 0 0 36px;">${renderLogo()}</div>
            ${content}
            <p class="footer" style="margin: 16px 0 0; padding: 24px 0 0; border-top: 1px solid ${COLORS.divider}; font-family: ${FONT_FAMILY}; font-size: 12px; line-height: 18px; color: ${COLORS.mutedText};">${FOOTER_TEXT}</p>
          </td>
        </tr>
      </table>
      <!--[if mso]></td></tr></table><![endif]-->
    </td>
  </tr>
</table>
</body>
</html>`

export const renderOtpEmailContent = ({
  otpPrefix,
  token,
  expiryMinutes,
}: OtpEmailTemplateData): string => {
  const content = [
    renderHeading("Your OTP"),
    renderCodeBox({ code: token, prefix: otpPrefix }),
    renderParagraph(
      `This OTP expires in <b>${expiryMinutes} minutes</b> and can only be used once.`,
    ),
    renderCallout(
      `Make sure you're on ${renderBaseUrlHostLink()} before entering this OTP. Don't share it with anyone. The Isomer team will never ask for it.`,
    ),
    renderParagraph(
      `Didn't request this? You can safely ignore this email. If it keeps happening, contact ${renderLink(ISOMER_SUPPORT_LINK, ISOMER_SUPPORT_EMAIL)}.`,
    ),
  ].join("\n")

  return renderEmailLayout({
    preheader: `Reference ${otpPrefix} &middot; expires in ${expiryMinutes} minutes`,
    content,
  })
}
