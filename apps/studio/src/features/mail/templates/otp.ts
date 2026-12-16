import { ISOMER_SUPPORT_EMAIL, ISOMER_SUPPORT_LINK } from "~/constants/misc"
import { env } from "~/env.mjs"
import { getBaseUrl } from "~/utils/getBaseUrl"

import type { OtpEmailTemplateData } from "./types"
import { escapeHtml } from "../utils"

// Postman sanitises the body before sending, so only what its allowlist keeps
// can be used here. Anything else is silently dropped, and the text inside a
// dropped tag (a `<style>` block, say) is shown to the reader as body text.
// Rules: `XSS_EMAIL_OPTION` in opengovsg/postmangovsg
// (shared/src/templating/xss-options.ts), on top of the `xss` defaults.
//
// In practice:
// - no `<style>`, `<html>`, `<head>` or `<body>`, and no comments
// - no `class`, `bgcolor`, `align`, `valign`, `role` or `cellpadding`
// - `<div>` keeps no attributes, so anything styled is a `p`, `span` or table
// - `line-height` is dropped, but the `font` shorthand is kept (see `font`)
//
// `otp.test.ts` checks the output against these rules.
//
// Classic Outlook for Windows (the mail client on GSIB) lays out HTML with
// Word, which adds its own limits:
// - a `margin` on a `<table>` is not space around the table; it shows up as
//   extra space inside the cells. Spacing after a table is the top margin of
//   the paragraph that follows it.
// - `display: none` does not hide an `<img>`, so there is one logo only
// - `border-radius` and `max-width` are ignored: corners are square and the
//   card fills the reading pane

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

// Postman drops `line-height` but keeps `font`, so the line height rides in
// the shorthand.
const font = ({
  size,
  lineHeight,
  bold = false,
}: {
  size: number
  lineHeight: number
  bold?: boolean
}) => `font: ${bold ? "bold " : ""}${size}px/${lineHeight}px ${FONT_FAMILY};`

// Tables carry no `cellpadding` or `cellspacing` after sanitising, so the
// spacing is reset in CSS.
const TABLE_RESET = "border-collapse: separate; border-spacing: 0;"

// `spaceAbove` is for a paragraph that follows a table (see the Outlook note
// at the top of this file).
const renderParagraph = (html: string, { spaceAbove = 0 } = {}) =>
  `<p style="margin: ${spaceAbove}px 0 24px; ${font({ size: 15, lineHeight: 24 })} color: ${COLORS.text};">${html}</p>`

const renderHeading = (text: string) =>
  `<h1 style="margin: 0 0 24px; ${font({ size: 22, lineHeight: 30, bold: true })} color: ${COLORS.text};">${text}</h1>`

const renderLink = (href: string, text: string) =>
  `<a href="${href}" style="color: ${COLORS.link}; text-decoration: underline;">${text}</a>`

const renderCodeBox = ({
  code,
  prefix,
}: {
  code: string
  prefix?: string
}) => `<table style="${TABLE_RESET}">
  <tr>
    ${
      prefix
        ? `<td style="padding: 0 12px 0 0; ${font({ size: 18, lineHeight: 24 })} color: ${COLORS.mutedText}; white-space: nowrap;">${prefix}&nbsp;&ndash;</td>`
        : ""
    }
    <td style="background-color: ${COLORS.codeBackground}; border: 1px solid ${COLORS.codeBorder}; border-radius: 6px; padding: 12px 16px 12px 20px; ${font({ size: 28, lineHeight: 36, bold: true })} letter-spacing: 4px; color: ${COLORS.codeText}; white-space: nowrap;">${code}</td>
  </tr>
</table>`

const renderCallout = (html: string) =>
  `<table style="width: 100%; ${TABLE_RESET}">
  <tr>
    <td style="background-color: ${COLORS.calloutBackground}; border: 1.5px solid ${COLORS.calloutBorder}; border-radius: 8px; padding: 16px 20px; ${font({ size: 15, lineHeight: 24 })} color: ${COLORS.text};">${html}</td>
  </tr>
</table>`

// The `font-*` styles are for the alt text, shown when images are blocked.
const renderLogo = () =>
  `<img src="${escapeHtml(getAssetUrl("/assets/email/isomer-logo-email.png"))}" width="${LOGO_WIDTH}" height="${LOGO_HEIGHT}" alt="Isomer" style="display: block; width: ${LOGO_WIDTH}px; height: ${LOGO_HEIGHT}px; border: 0; font-family: ${FONT_FAMILY}; font-size: 22px; font-weight: bold; color: ${COLORS.text};" />`

// Hidden text that mail clients show as the preview snippet. It is a `span`
// because Postman strips the style from a `div`, which would make it visible.
// `&#847;&zwnj;` padding stops clients from pulling body text into the snippet.
const renderPreheader = (text: string) =>
  `<span style="display: none; max-height: 0; font-size: 1px; color: ${COLORS.pageBackground};">${text}${"&#847;&zwnj;&nbsp;".repeat(40)}</span>`

const FOOTER_TEXT =
  "This is an auto-generated message. Please do not reply to this email."

// There are no media queries (Postman drops `<style>`), so one set of sizes has
// to work everywhere. The side padding is sized so the OTP row fits a 360px
// phone without scrolling sideways.
const renderEmailLayout = ({
  preheader,
  content,
}: {
  preheader: string
  content: string
}) => `${renderPreheader(preheader)}
<table style="width: 100%; ${TABLE_RESET} background-color: ${COLORS.pageBackground};">
  <tr>
    <td style="padding: 32px 8px;">
      <table style="width: 100%; max-width: 600px; margin: 0 auto; ${TABLE_RESET} background-color: ${COLORS.cardBackground}; border: 1px solid ${COLORS.cardBorder}; border-radius: 8px;">
        <tr>
          <td style="padding: 40px 32px;">
            <p style="margin: 0 0 36px;">${renderLogo()}</p>
            ${content}
            <p style="margin: 16px 0 0; padding: 24px 0 0; border-top: 1px solid ${COLORS.divider}; ${font({ size: 12, lineHeight: 18 })} color: ${COLORS.mutedText};">${FOOTER_TEXT}</p>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>`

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
      { spaceAbove: 32 },
    ),
    renderCallout(
      `Make sure you're on ${renderBaseUrlHostLink()} before entering this OTP. Don't share it with anyone. The Isomer team will never ask for it.`,
    ),
    renderParagraph(
      `Didn't request this? You can safely ignore this email. If it keeps happening, contact ${renderLink(ISOMER_SUPPORT_LINK, ISOMER_SUPPORT_EMAIL)}.`,
      { spaceAbove: 24 },
    ),
  ].join("\n")

  return renderEmailLayout({
    preheader: `Reference ${otpPrefix} &middot; expires in ${expiryMinutes} minutes`,
    content,
  })
}
