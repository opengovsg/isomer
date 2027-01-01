import { createBaseLogger } from "~/lib/logger"
import { isValidEmail } from "~/utils/email"

import type {
  AccountDeactivationEmailTemplateData,
  AccountDeactivationWarningEmailTemplateData,
  AuditLogExportBatchReadyEmailTemplateData,
  AuditLogExportFailedEmailTemplateData,
  AuditLogExportReadyEmailTemplateData,
  BaseEmailTemplateData,
  CancelSchedulePageTemplateData,
  CancelScheduleUnpublishTemplateData,
  EmailTemplate,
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
} from "./templates"
import { sendMail } from "../../lib/mail"
import { templates } from "./templates"

const logger = createBaseLogger({ path: "features/mail/service" })

interface SendEmailWithTemplateProps {
  data: BaseEmailTemplateData
  template: EmailTemplate
  emailType: string
}
async function sendEmailWithTemplate({
  data,
  template,
  emailType,
}: SendEmailWithTemplateProps): Promise<void> {
  if (!isValidEmail(data.recipientEmail)) {
    logger.error({ email: data.recipientEmail }, "Invalid email format")
    throw new Error("Invalid email format")
  }

  // Drop malformed cc addresses rather than failing the send for everyone
  const validCc = data.cc?.filter((email) => {
    if (isValidEmail(email)) return true
    logger.warn({ email }, "Invalid cc email format")
    return false
  })

  try {
    await sendMail({
      recipient: data.recipientEmail,
      subject: template.subject,
      body: template.body,
      cc: validCc,
    })
  } catch (error) {
    logger.error(
      { email: data.recipientEmail, originalError: error },
      `Failed to send ${emailType} email`,
    )
    throw error
  }
}

export async function sendInvitation(
  data: InvitationEmailTemplateData,
): Promise<void> {
  await sendEmailWithTemplate({
    data,
    template: templates.invitation(data),
    emailType: "invitation",
  })
}

export async function sendOtpEmail(data: OtpEmailTemplateData): Promise<void> {
  await sendEmailWithTemplate({
    data,
    template: templates.otp(data),
    emailType: "OTP",
  })
}

export async function sendLoginAlertEmail(
  data: LoginAlertEmailTemplateData,
): Promise<void> {
  await sendEmailWithTemplate({
    data,
    template: templates.loginAlert(data),
    emailType: "login alert",
  })
}

export async function sendMainPocNominationEmail(
  data: MainPocNominationEmailTemplateData,
): Promise<void> {
  await sendEmailWithTemplate({
    data,
    template: templates.mainPocNomination(data),
    emailType: "main POC nomination",
  })
}

export async function sendScheduledPageEmail(
  data: SchedulePageTemplateData,
): Promise<void> {
  await sendEmailWithTemplate({
    data,
    template: templates.schedulePage(data),
    emailType: "scheduled page",
  })
}

export async function sendCancelSchedulePageEmail(
  data: CancelSchedulePageTemplateData,
): Promise<void> {
  await sendEmailWithTemplate({
    data,
    template: templates.cancelSchedulePage(data),
    emailType: "cancel scheduled page",
  })
}

export async function sendScheduledUnpublishEmail(
  data: ScheduleUnpublishTemplateData,
): Promise<void> {
  await sendEmailWithTemplate({
    data,
    template: templates.scheduleUnpublish(data),
    emailType: "scheduled unpublish",
  })
}

export async function sendCancelScheduleUnpublishEmail(
  data: CancelScheduleUnpublishTemplateData,
): Promise<void> {
  await sendEmailWithTemplate({
    data,
    template: templates.cancelScheduleUnpublish(data),
    emailType: "cancel scheduled unpublish",
  })
}

export async function sendFailedPublishEmail(
  data: FailedPublishTemplateData,
): Promise<void> {
  await sendEmailWithTemplate({
    data,
    template: templates.failedPublish(data),
    emailType: "failed publish",
  })
}

export async function sendFailedUnpublishEmail(
  data: FailedUnpublishTemplateData,
): Promise<void> {
  await sendEmailWithTemplate({
    data,
    template: templates.failedUnpublish(data),
    emailType: "failed unpublish",
  })
}

export async function sendFailedSiteRebuildEmail(
  data: FailedSiteRebuildTemplateData,
): Promise<void> {
  await sendEmailWithTemplate({
    data,
    template: templates.failedSiteRebuild(data),
    emailType: "failed site rebuild",
  })
}

export async function sendSiteUpdatedEmail(
  data: SiteUpdatedTemplateData,
): Promise<void> {
  await sendEmailWithTemplate({
    data,
    template: templates.siteUpdated(data),
    emailType: "site updated",
  })
}

export async function sendSiteUpdateFailedEmail(
  data: SiteUpdateFailedTemplateData,
): Promise<void> {
  await sendEmailWithTemplate({
    data,
    template: templates.siteUpdateFailed(data),
    emailType: "site update failed",
  })
}

export async function sendPublishAlertContentPublisherEmail(
  data: PublishAlertContentPublisherEmailTemplateData,
): Promise<void> {
  await sendEmailWithTemplate({
    data,
    template: templates.publishAlertContentPublisher(data),
    emailType: "publish alert content publisher",
  })
}

export async function sendPublishAlertSiteAdminEmail(
  data: PublishAlertSiteAdminEmailTemplateData,
): Promise<void> {
  await sendEmailWithTemplate({
    data,
    template: templates.publishAlertSiteAdmin(data),
    emailType: "publish alert site admin",
  })
}

export async function sendAccountDeactivationWarningEmail(
  data: AccountDeactivationWarningEmailTemplateData,
): Promise<void> {
  await sendEmailWithTemplate({
    data,
    template: templates.accountDeactivationWarning(data),
    emailType: "account deactivation warning",
  })
}

export async function sendAccountDeactivationEmail(
  data: AccountDeactivationEmailTemplateData,
): Promise<void> {
  await sendEmailWithTemplate({
    data,
    template: templates.accountDeactivation(data),
    emailType: "account deactivation",
  })
}

export async function sendGazetteDeletionEmail(
  data: GazetteDeletionEmailTemplateData,
): Promise<void> {
  await sendEmailWithTemplate({
    data,
    template: templates.gazetteDeletion(data),
    emailType: "gazette deletion",
  })
}

export async function sendAuditLogExportReadyEmail(
  data: AuditLogExportReadyEmailTemplateData,
): Promise<void> {
  await sendEmailWithTemplate({
    data,
    template: templates.auditLogExportReady(data),
    emailType: "audit log export ready",
  })
}

export async function sendAuditLogExportFailedEmail(
  data: AuditLogExportFailedEmailTemplateData,
): Promise<void> {
  await sendEmailWithTemplate({
    data,
    template: templates.auditLogExportFailed(data),
    emailType: "audit log export failed",
  })
}

export async function sendAuditLogExportBatchReadyEmail(
  data: AuditLogExportBatchReadyEmailTemplateData,
): Promise<void> {
  await sendEmailWithTemplate({
    data,
    template: templates.auditLogExportBatchReady(data),
    emailType: "audit log export batch ready",
  })
}
