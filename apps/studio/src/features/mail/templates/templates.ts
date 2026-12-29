import { toZonedTime } from "date-fns-tz"
import { ISOMER_SUPPORT_EMAIL, ISOMER_SUPPORT_LINK } from "~/constants/misc"
import { env } from "~/env.mjs"
import { formatScheduledAtDate } from "~/lib/dates"
import { MAX_DAYS_FROM_LAST_LOGIN } from "~/server/modules/user/constants"
import { formatFileSizeLimit } from "~/utils/formatFileSizeLimit"
import { getStudioResourceUrl } from "~/utils/resources"
import { RoleType } from "~prisma/generated/generatedEnums"

import type {
  AccountDeactivationEmailTemplateData,
  AccountDeactivationWarningEmailTemplateData,
  AuditLogExportBatchReadyEmailTemplateData,
  AuditLogExportDownloadLink,
  AuditLogExportFailedEmailTemplateData,
  AuditLogExportReadyEmailTemplateData,
  CancelSchedulePageTemplateData,
  CancelScheduleUnpublishTemplateData,
  EmailTemplate,
  EmailTemplateFunction,
  FailedPublishTemplateData,
  FailedSiteRebuildTemplateData,
  FailedUnpublishTemplateData,
  GazetteDeletionEmailTemplateData,
  InvitationEmailTemplateData,
  LoginAlertEmailTemplateData,
  MainPocNominationEmailTemplateData,
  OtpEmailTemplateData,
  PublishAlertContentPublisherEmailTemplateData,
  PublishAlertSiteAdminEmailTemplateData,
  SchedulePageTemplateData,
  ScheduleUnpublishTemplateData,
  SiteUpdateFailedTemplateData,
  SiteUpdatedTemplateData,
} from "./types"
import { escapeHtml, escapeTemplateArguments, unescapeHtml } from "../utils"
import { renderOtpEmailContent, renderOtpEmailSubject } from "./otp"

// `sizeInBytes` is `null` only when the size genuinely couldn't be
// determined (e.g. a HEAD request failing) — a real 0-byte file must still
// format as a size, not fall into the same placeholder, or an empty-but-valid
// CSV becomes indistinguishable from a lookup failure.
const formatExportSize = (sizeInBytes: number | null): string =>
  sizeInBytes !== null
    ? formatFileSizeLimit({ bytes: sizeInBytes })
    : "unknown size"

const getDownloadLinkLabel = (
  label: AuditLogExportDownloadLink["label"],
  longMonth: string,
  sizeInBytes: number | null,
) => {
  return `Download ${label} review logs for ${longMonth} [.csv, ${formatExportSize(sizeInBytes)}]`
}

const constructStudioRedirect = () =>
  `<a target="_blank" href="${escapeHtml(env.NEXT_PUBLIC_APP_URL)}">${escapeHtml(env.NEXT_PUBLIC_APP_URL?.replace("https://", ""))}</a>`

export const gazetteDeletionTemplate = (
  data: GazetteDeletionEmailTemplateData,
) => {
  const { fileId, gazetteTitle } = data

  // Greeting is not personalised. This email goes to all site admins (to + cc).
  return {
    subject: `[Isomer Studio] The gazette with file id: ${fileId} and title: ${gazetteTitle} has been deleted`,
    body: `<p>Hi everyone,</p>
<p>The gazette ${gazetteTitle} has been deleted from your site and removed from the search results</p>
<p>If you believe this was a mistake or need assistance, please contact <a href="${ISOMER_SUPPORT_LINK}">${ISOMER_SUPPORT_EMAIL}</a>.</p>
<p>Best,</p>
<p>Isomer team</p>`,
  }
}

const invitationTemplate = (
  data: InvitationEmailTemplateData,
): EmailTemplate => {
  let roleAction: string
  switch (data.role) {
    case RoleType.Admin:
      roleAction =
        "edit and publish the content, as well as manage users and site settings"
      break
    case RoleType.Publisher:
      roleAction = "edit and publish content"
      break
    case RoleType.Editor:
      roleAction = "edit content"
      break
    default:
      const _: never = data.role
      throw new Error(`Unknown role. Please check the role type.`)
  }

  const { inviterName, recipientEmail, siteName, role, isSingpassEnabled } =
    data

  const emailBodyParts = [
    `<p>Hi ${recipientEmail},</p>
<p>${inviterName} has invited you to edit ${siteName} on Isomer Studio as ${role}. As a ${role}, you can ${roleAction}.</p>
<p></p>
<p>To start editing, log in to Isomer Studio and activate your account: ${constructStudioRedirect()}</p>`,
    ...(isSingpassEnabled
      ? [
          `<p>You will need to set up Two-Factor Authentication (2FA) using Singpass. Please have your Singpass ready to complete activation.</p>`,
        ]
      : []),
    `<p>Best,</p>
<p>Isomer team</p>`,
  ]

  return {
    subject: "[Isomer Studio] Activate your account to edit Isomer sites",
    body: emailBodyParts.join("<p></p>").trim(),
  }
}

// FYI: Currently, we only send this email to users when Singpass has been disabled.
const loginAlertTemplate = (
  data: LoginAlertEmailTemplateData,
): EmailTemplate => {
  const { recipientEmail } = data
  return {
    subject: `[Isomer Studio] Successful Login to Your Account`,
    body: `<p>Hi ${recipientEmail},</p>
<p>We wanted to let you know that your account was accessed successfully.</p>
<p>If this was you, no action is needed.</p>
<p><strong>Note:</strong> You're receiving this notification because your account was logged into during a Singpass authentication outage. If you are not the one who logged in, please contact <a href="${ISOMER_SUPPORT_LINK}">${ISOMER_SUPPORT_EMAIL}</a> immediately.</p>
<p>Best,</p>
<p>Isomer team</p>`,
  }
}

const mainPocNominationTemplate = (
  data: MainPocNominationEmailTemplateData,
): EmailTemplate => {
  const { recipientEmail, nominatorName, nominatorEmail, siteName } = data
  const nominator = nominatorName
    ? `${nominatorName} (${nominatorEmail})`
    : nominatorEmail

  return {
    subject: `[Isomer Studio] You're now a main point of contact for ${unescapeHtml(siteName)}`,
    body: `<p>Hi ${recipientEmail},</p>
<p>${nominator} has made you a main point of contact (POC) for ${siteName} on Isomer Studio.</p>
<p>We contact the main POC first in an emergency, such as a security issue, and about important changes to your site.</p>
<p>Please keep your phone number, job function and designation up to date. Log in to Isomer Studio and open Edit profile from your avatar menu: ${constructStudioRedirect()}</p>
<p>If you shouldn't be the main POC, ask an Admin of ${siteName} to remove you.</p>
<p>Best,</p>
<p>Isomer team</p>`,
  }
}

const schedulePageTemplate = (
  data: SchedulePageTemplateData,
): EmailTemplate => {
  const { recipientEmail, scheduledAt, resource } = data
  const studioResourceUrl = getStudioResourceUrl(resource)
  return {
    subject: `[Isomer Studio] You scheduled a page to be published`,
    body: `<p>Hi ${recipientEmail},</p>
    <p>You’ve scheduled a page to be published at a later time. Your page will publish at: <strong>${formatScheduledAtDate(toZonedTime(scheduledAt, "Asia/Singapore"), false)} (SGT)</strong>.</p>
    <p>Log in to Isomer Studio at ${studioResourceUrl} to modify or cancel your schedule.</p>
    <p>Best,</p>
    <p>Isomer team</p>`,
  }
}

const cancelSchedulePageTemplate = (
  data: CancelSchedulePageTemplateData,
): EmailTemplate => {
  const { recipientEmail, resource } = data
  const studioResourceUrl = getStudioResourceUrl(resource)
  return {
    subject: `[Isomer Studio] Schedule to publish was cancelled`,
    body: `<p>Hi ${recipientEmail},</p>
    <p>Your schedule to publish "${resource.title}" has been cancelled. The page is now in draft mode.</p>
    <p>Log in to Isomer Studio at ${studioResourceUrl} to manage changes to your page.</p>
    <p>Best,</p>
    <p>Isomer team</p>`,
  }
}

const scheduleUnpublishTemplate = (
  data: ScheduleUnpublishTemplateData,
): EmailTemplate => {
  const { recipientEmail, scheduledAt, resource } = data
  const studioResourceUrl = getStudioResourceUrl(resource)
  return {
    subject: `[Isomer Studio] You scheduled a page to be unpublished`,
    body: `<p>Hi ${recipientEmail},</p>
    <p>You’ve scheduled a page to be unpublished at a later time. Your page will be unpublished at: <strong>${formatScheduledAtDate(toZonedTime(scheduledAt, "Asia/Singapore"), false)} (SGT)</strong>.</p>
    <p>Log in to Isomer Studio at ${studioResourceUrl} to modify or cancel your schedule.</p>
    <p>Best,</p>
    <p>Isomer team</p>`,
  }
}

const cancelScheduleUnpublishTemplate = (
  data: CancelScheduleUnpublishTemplateData,
): EmailTemplate => {
  const { recipientEmail, resource } = data
  const studioResourceUrl = getStudioResourceUrl(resource)
  return {
    subject: `[Isomer Studio] Schedule to unpublish was cancelled`,
    body: `<p>Hi ${recipientEmail},</p>
    <p>Your schedule to unpublish "${resource.title}" has been cancelled. The page remains published.</p>
    <p>Log in to Isomer Studio at ${studioResourceUrl} to manage changes to your page.</p>
    <p>Best,</p>
    <p>Isomer team</p>`,
  }
}

const failedPublishTemplate = (
  data: FailedPublishTemplateData,
): EmailTemplate => {
  const { recipientEmail, isScheduled, resource } = data
  const studioResourceUrl = getStudioResourceUrl(resource)
  switch (isScheduled) {
    case true:
      return {
        subject: `[Isomer Studio] We couldn’t publish your page that was scheduled`,
        body: `<p>Hi ${recipientEmail},</p>
        <p>We couldn’t publish the page ${resource.title} that you scheduled.</p>
        <p>Please log in to Isomer Studio at ${studioResourceUrl} and try publishing the page again.</p>
        <p>Best,</p>
        <p>Isomer team</p>`,
      }
    case false:
      return {
        subject: `[Isomer Studio] We couldn’t publish your page`,
        body: `<p>Hi ${recipientEmail},</p>
        <p>We couldn’t publish the page ${resource.title} that you tried to publish.</p>
        <p>Please log in to Isomer Studio at ${studioResourceUrl} and try publishing the page again.</p>
        <p>Best,</p>
        <p>Isomer team</p>`,
      }
  }
}

const failedUnpublishTemplate = (
  data: FailedUnpublishTemplateData,
): EmailTemplate => {
  const { recipientEmail, isScheduled, resource } = data
  const studioResourceUrl = getStudioResourceUrl(resource)
  switch (isScheduled) {
    case true:
      return {
        subject: `[Isomer Studio] We couldn’t unpublish your page that was scheduled`,
        body: `<p>Hi ${recipientEmail},</p>
        <p>We couldn’t unpublish the page ${resource.title} that you scheduled.</p>
        <p>Please log in to Isomer Studio at ${studioResourceUrl} and try unpublishing the page again.</p>
        <p>Best,</p>
        <p>Isomer team</p>`,
      }
    case false:
      return {
        subject: `[Isomer Studio] We couldn’t unpublish your page`,
        body: `<p>Hi ${recipientEmail},</p>
        <p>We couldn’t unpublish the page ${resource.title} that you tried to unpublish.</p>
        <p>Please log in to Isomer Studio at ${studioResourceUrl} and try unpublishing the page again.</p>
        <p>Best,</p>
        <p>Isomer team</p>`,
      }
  }
}

// Unlike failedPublish/failedUnpublish, the page-level action here already
// succeeded and only the follow-up site rebuild failed. The copy must not
// tell the reader to retry the page action, since retrying e.g. unpublish on
// an already-unpublished page just throws PageAlreadyUnpublishedError.
const failedSiteRebuildTemplate = (
  data: FailedSiteRebuildTemplateData,
): EmailTemplate => {
  const { recipientEmail, resource, verb } = data
  const studioResourceUrl = getStudioResourceUrl(resource)
  return {
    subject: `[Isomer Studio] Your site may not reflect recent changes`,
    body: `<p>Hi ${recipientEmail},</p>
    <p>Your page ${resource.title} was successfully ${verb}ed, but we ran into an issue updating your live site to reflect this change.</p>
    <p>Please check your site directly at ${studioResourceUrl}, and contact ${ISOMER_SUPPORT_EMAIL} if it still hasn't updated after a while.</p>
    <p>Best,</p>
    <p>Isomer team</p>`,
  }
}

// Sent for both publish- and unpublish-triggered CodeBuild jobs (this is the
// only call site, in webhook.utils.ts, and it doesn't know which action a
// given job was for), so the copy is intentionally generic rather than
// claiming the page is now live.
const siteUpdatedTemplate = (data: SiteUpdatedTemplateData): EmailTemplate => {
  const { recipientEmail, resource, ...rest } = data
  const studioResourceUrl = getStudioResourceUrl(resource)
  switch (rest.isScheduled) {
    case true:
      return {
        subject: `[Isomer Studio] Your scheduled page was successfully updated`,
        body: `<p>Hi ${recipientEmail},</p>
        <p>Your page ${resource.title} was successfully updated as scheduled.</p>
        <p> You can view the current status of your page on Isomer Studio at ${studioResourceUrl}.</p>
        <p>Best,</p>
        <p>Isomer team</p>`,
      }
    case false:
      return {
        subject: `[Isomer Studio] Your changes were successfully updated`,
        body: `<p>Hi ${recipientEmail},</p>
        <p>Your changes to page ${resource.title} have been successfully updated.</p>
        <p> You can view the current status of your page on Isomer Studio at ${studioResourceUrl}.</p>
        <p>Best,</p>
        <p>Isomer team</p>`,
      }
  }
}

// Failure counterpart to siteUpdatedTemplate above, with the same ambiguity
// (webhook.utils.ts doesn't know if the failed build was for a publish or an
// unpublish), so this uses generic "update" copy instead of failedPublish's
// "publish" wording, which would be wrong for an unpublish-triggered build.
const siteUpdateFailedTemplate = (
  data: SiteUpdateFailedTemplateData,
): EmailTemplate => {
  const { recipientEmail, isScheduled, resource } = data
  const studioResourceUrl = getStudioResourceUrl(resource)
  switch (isScheduled) {
    case true:
      return {
        subject: `[Isomer Studio] We couldn't update your site as scheduled`,
        body: `<p>Hi ${recipientEmail},</p>
        <p>We couldn't update your site to reflect the scheduled change to ${resource.title}.</p>
        <p>Please log in to Isomer Studio at ${studioResourceUrl} and try the action again.</p>
        <p>Best,</p>
        <p>Isomer team</p>`,
      }
    case false:
      return {
        subject: `[Isomer Studio] We couldn't update your site`,
        body: `<p>Hi ${recipientEmail},</p>
        <p>We couldn't update your site to reflect your change to ${resource.title}.</p>
        <p>Please log in to Isomer Studio at ${studioResourceUrl} and try the action again.</p>
        <p>Best,</p>
        <p>Isomer team</p>`,
      }
  }
}

const publishAlertContentPublisherTemplate = (
  data: PublishAlertContentPublisherEmailTemplateData,
): EmailTemplate => {
  const { recipientEmail, siteName, resource } = data
  const studioResourceUrl = getStudioResourceUrl(resource)

  return {
    subject: `[Isomer Studio] ${unescapeHtml(resource.title)} has been published`,
    body: `<p>Hi ${recipientEmail},</p>
    <p>You have successfully published "${resource.title}" on ${siteName}. You can access your published content on Isomer Studio at <a href="${studioResourceUrl}">${studioResourceUrl}</a>.</p>
    <p><strong>Note:</strong> You're receiving this notification because content was published during a Singpass authentication outage. If you didn't authorize this publication, please contact <a href="${ISOMER_SUPPORT_LINK}">${ISOMER_SUPPORT_EMAIL}</a> immediately.</p>
    <p>Best,</p>
    <p>Isomer team</p>`,
  }
}

const publishAlertSiteAdminTemplate = (
  data: PublishAlertSiteAdminEmailTemplateData,
): EmailTemplate => {
  const { recipientEmail, publisherEmail, siteName, resource } = data
  const studioResourceUrl = getStudioResourceUrl(resource)

  return {
    subject: `[Isomer Studio] ${unescapeHtml(resource.title)} has been published`,
    body: `<p>Hi ${recipientEmail},</p>
    <p>${publisherEmail} has published "${resource.title}" on ${siteName}. You can view the published content on Isomer Studio at <a href="${studioResourceUrl}">${studioResourceUrl}</a>.</p>
    <p><strong>Note:</strong> You're receiving this notification because content was published during a Singpass authentication outage. As a site admin, we want to keep you informed of all publishing activities. If you have any concerns, please contact <a href="${ISOMER_SUPPORT_LINK}">${ISOMER_SUPPORT_EMAIL}</a> immediately.</p>
    <p>Best,</p>
    <p>Isomer team</p>`,
  }
}

const accountDeactivationWarningTemplate = (
  data: AccountDeactivationWarningEmailTemplateData,
): EmailTemplate => {
  const { recipientEmail, siteNames, inHowManyDays } = data
  return {
    subject: `[Isomer Studio] Account deactivation warning - ${inHowManyDays} days remaining`,
    body: `<p>Hi ${recipientEmail},</p>
<p>We noticed you haven’t logged in for a while. To keep your account active, please log in within the next ${inHowManyDays} days at ${constructStudioRedirect()}.</p>
<p>This is a standard security measure to protect your sites and data.</p>
<p>If your account becomes deactivated, you will lose access to the following sites:</p>
<ul>${siteNames.map((site) => `<li>${site}</li>`).join("")}</ul>
<p>Your content will still be preserved, but you won’t be able to access or manage these sites unless your account is reactivated.</p>
<p>Best,</p>
<p>Isomer team</p>`,
  }
}

const accountDeactivationTemplate = (
  data: AccountDeactivationEmailTemplateData,
): EmailTemplate => {
  const { recipientEmail, sitesAndAdmins } = data

  const siteSpecificInstructions = sitesAndAdmins
    .map(({ siteName, adminEmails }) => {
      if (adminEmails.length > 0) {
        return `
          <p><b>${siteName}</b></p>
          <p>To regain access, please contact one of your site's administrators:</p>
          <ul>${adminEmails.map((email) => `<li>${email}</li>`).join("")}</ul>
        `
      }
      return `
        <p><b>${siteName}</b></p>
        <p>There are no administrators for this site. To be added back, please send an email to <a href="${ISOMER_SUPPORT_LINK}">${ISOMER_SUPPORT_EMAIL}</a> with your line manager in CC for approval.</p>
      `
    })
    .join("")

  const emailBody = [
    `<p>Hi ${recipientEmail},</p>`,
    `<p>Your Isomer Studio account has been removed as you have not logged in for over ${MAX_DAYS_FROM_LAST_LOGIN} days. This is a standard security measure to protect your site data.</p>`,
    `<p>Your content and previous contributions have been preserved. Your site(s) will continue to be accessible to visitors, and all your work remains intact.</p>`,
    `<p>To regain access to your site(s), please follow the instructions below:</p>`,
    siteSpecificInstructions,
    `<p>Best,</p>`,
    `<p>Isomer team</p>`,
  ].join("")

  return {
    subject: `[Isomer Studio] Your account has been deactivated due to inactivity`,
    body: emailBody,
  }
}

// `data` is already HTML-escaped by the `escapeTemplateArguments` wrapper on
// the `templates` export (including nested fields like `link.url`), so no
// field may be escaped again here: double-escaping turns `&` in the signed
// URL's query string into `&amp;amp;`, which breaks the S3 signature.
const auditLogExportReadyTemplate = (
  data: AuditLogExportReadyEmailTemplateData,
): EmailTemplate => {
  const { recipientEmail, siteName, month, link, sizeInBytes, expiresAt } = data

  const logName = link.label === "access" ? "Access" : "Audit"

  const downloadLink = `<a href="${link.url}">${getDownloadLinkLabel(link.label, month, sizeInBytes)}</a>`

  return {
    subject: `[Isomer] ${logName} logs for ${month} for your site (${unescapeHtml(siteName)}) is ready`,
    body: `<p>Hi ${recipientEmail},</p>
<p>You requested for audit logs for your site(s) for ${month}. This link will expire on ${expiresAt}.</p>
<p>${downloadLink}</p>
<br/>
<p>Best,</p>
<p>Isomer team</p>`,
  }
}

// `data` is pre-escaped by `escapeTemplateArguments` — see the note on
// `auditLogExportReadyTemplate`.
const auditLogExportFailedTemplate = (
  data: AuditLogExportFailedEmailTemplateData,
): EmailTemplate => {
  const { recipientEmail, siteName, month } = data

  return {
    subject: `[Isomer Studio] Your audit log export for ${unescapeHtml(siteName)} (${month}) could not be generated`,
    body: `<p>Hi ${recipientEmail},</p>
<p>We're sorry — we couldn't generate your audit log export for ${siteName} (${month}).</p>
<p>Please try again later. If the problem persists, contact <a href="${ISOMER_SUPPORT_LINK}">${ISOMER_SUPPORT_EMAIL}</a>.</p>
<br/>
<p>Best,</p>
<p>Isomer team</p>`,
  }
}

// `data` is pre-escaped by `escapeTemplateArguments` — see the note on
// `auditLogExportReadyTemplate`. One email covering every site an "allSites"
// ask resolved to: `links` for sites whose export succeeded, `failedSiteNames`
// for sites that exhausted retries.
const auditLogExportBatchReadyTemplate = (
  data: AuditLogExportBatchReadyEmailTemplateData,
): EmailTemplate => {
  const { recipientEmail, month, reportLabel, links, failedSiteNames } = data

  const logName = reportLabel === "access" ? "Access" : "Audit"
  const totalCount = links.length + failedSiteNames.length

  // Each sibling site completes independently, so its Download Window can
  // expire at a slightly different instant. Most batches finish in one sweep
  // and share a single expiry — keep the common case a plain sentence, and
  // only fall back to per-link expiry text when they genuinely differ.
  const distinctExpiries = new Set(links.map((link) => link.expiresAt))
  const sharedExpiry =
    distinctExpiries.size === 1 ? links[0]?.expiresAt : undefined

  // The link text is the site name itself — not a repeated "Download {label}
  // review logs for {month} [.csv, ...]" string on every row, which carries
  // no distinguishing information when every row shares the same month and
  // label (already stated in the intro above).
  const linkItems = links
    .map(({ siteName, url, sizeInBytes, expiresAt }) => {
      const expiryText = sharedExpiry ? "" : `, expires ${expiresAt}`
      return `<li><a href="${url}">${siteName}</a> (${formatExportSize(sizeInBytes)}${expiryText})</li>`
    })
    .join("")

  const failedSection =
    failedSiteNames.length > 0
      ? `<p>We couldn't generate ${logName.toLowerCase()} logs for the following site(s). Please try requesting them again, and contact <a href="${ISOMER_SUPPORT_LINK}">${ISOMER_SUPPORT_EMAIL}</a> if the problem persists:</p>
<ul>${failedSiteNames.map((siteName) => `<li>${siteName}</li>`).join("")}</ul>`
      : ""

  return {
    subject: `[Isomer] ${logName} logs for ${month} for your sites`,
    body: `<p>Hi ${recipientEmail},</p>
<p>You requested ${logName.toLowerCase()} logs for all your sites for ${month}. ${links.length} of ${totalCount} site(s) succeeded.${sharedExpiry ? ` Each link below will expire on ${sharedExpiry}.` : ""}</p>
${linkItems.length > 0 ? `<ol>${linkItems}</ol>` : ""}
${failedSection}
<br/>
<p>Best,</p>
<p>Isomer team</p>`,
  }
}

const otpTemplate = (data: OtpEmailTemplateData): EmailTemplate => ({
  subject: renderOtpEmailSubject(),
  body: renderOtpEmailContent(data),
})

const _templates = {
  otp: otpTemplate satisfies EmailTemplateFunction<OtpEmailTemplateData>,
  invitation:
    invitationTemplate satisfies EmailTemplateFunction<InvitationEmailTemplateData>,
  loginAlert:
    loginAlertTemplate satisfies EmailTemplateFunction<LoginAlertEmailTemplateData>,
  mainPocNomination:
    mainPocNominationTemplate satisfies EmailTemplateFunction<MainPocNominationEmailTemplateData>,
  publishAlertContentPublisher:
    publishAlertContentPublisherTemplate satisfies EmailTemplateFunction<PublishAlertContentPublisherEmailTemplateData>,
  cancelSchedulePage:
    cancelSchedulePageTemplate satisfies EmailTemplateFunction<CancelSchedulePageTemplateData>,
  scheduleUnpublish:
    scheduleUnpublishTemplate satisfies EmailTemplateFunction<ScheduleUnpublishTemplateData>,
  cancelScheduleUnpublish:
    cancelScheduleUnpublishTemplate satisfies EmailTemplateFunction<CancelScheduleUnpublishTemplateData>,
  failedPublish:
    failedPublishTemplate satisfies EmailTemplateFunction<FailedPublishTemplateData>,
  failedUnpublish:
    failedUnpublishTemplate satisfies EmailTemplateFunction<FailedUnpublishTemplateData>,
  failedSiteRebuild:
    failedSiteRebuildTemplate satisfies EmailTemplateFunction<FailedSiteRebuildTemplateData>,
  siteUpdated:
    siteUpdatedTemplate satisfies EmailTemplateFunction<SiteUpdatedTemplateData>,
  siteUpdateFailed:
    siteUpdateFailedTemplate satisfies EmailTemplateFunction<SiteUpdateFailedTemplateData>,
  schedulePage:
    schedulePageTemplate satisfies EmailTemplateFunction<SchedulePageTemplateData>,
  publishAlertSiteAdmin:
    publishAlertSiteAdminTemplate satisfies EmailTemplateFunction<PublishAlertSiteAdminEmailTemplateData>,
  accountDeactivationWarning:
    accountDeactivationWarningTemplate satisfies EmailTemplateFunction<AccountDeactivationWarningEmailTemplateData>,
  accountDeactivation:
    accountDeactivationTemplate satisfies EmailTemplateFunction<AccountDeactivationEmailTemplateData>,
  gazetteDeletion:
    gazetteDeletionTemplate satisfies EmailTemplateFunction<GazetteDeletionEmailTemplateData>,
  auditLogExportReady:
    auditLogExportReadyTemplate satisfies EmailTemplateFunction<AuditLogExportReadyEmailTemplateData>,
  auditLogExportFailed:
    auditLogExportFailedTemplate satisfies EmailTemplateFunction<AuditLogExportFailedEmailTemplateData>,
  auditLogExportBatchReady:
    auditLogExportBatchReadyTemplate satisfies EmailTemplateFunction<AuditLogExportBatchReadyEmailTemplateData>,
} as const

export const templates = escapeTemplateArguments(_templates)
