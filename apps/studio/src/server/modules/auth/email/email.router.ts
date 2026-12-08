import type { SessionData } from "~/lib/types/session"
import type { GrowthbookAttributes } from "~/types/growthbook"
import { TRPCError } from "@trpc/server"
import { pick, set } from "lodash-es"
import { OTP_SEND_FAILED_ERROR_MESSAGE } from "~/constants/customErrorMessage"
import { ISOMER_SUPPORT_EMAIL } from "~/constants/misc"
import { env } from "~/env.mjs"
import { sendLoginAlertEmail } from "~/features/mail/service"
import {
  getIsEmailOtpEnabled,
  getIsSingpassDisabledInNonPreview,
  getIsSingpassEnabled,
} from "~/lib/growthbook"
import { sendMail } from "~/lib/mail"
import { sendSms } from "~/lib/sms"
import {
  emailSignInSchema,
  emailVerifyOtpSchema,
} from "~/schemas/auth/email/sign-in"
import { publicProcedure, router } from "~/server/trpc"
import { getBaseUrl } from "~/utils/getBaseUrl"
import { maskPhoneNumber } from "~/utils/maskPhoneNumber"

import { db } from "../../database"
import { defaultUserSelect } from "../../me/me.select"
import {
  consumeSmsCooldown,
  releaseSmsCooldown,
} from "../../rate-limit/rate-limit.service"
import { isUserDeleted } from "../../user/user.service"
import { isEmailWhitelisted } from "../../whitelist/whitelist.service"
import { VerificationError } from "../auth.error"
import { issueOtp, recordUserLogin, verifyToken } from "../auth.service"
import {
  createLoginAlertSmsBody,
  createOtpSmsBody,
  createVfnPrefix,
} from "../auth.util"
import { clearSessionData, toSessionVerificationToken } from "../session"
import { getSmsLoginPhone, upsertUser } from "./email.service"
import { getOtpFingerPrint } from "./utils"

// One response for every "cannot log in" reason, so it reveals nothing specific
// Function declarations, not arrow consts, so TypeScript narrows after the call
function throwNotWhitelistedError(): never {
  throw new TRPCError({
    code: "UNAUTHORIZED",
    message: "Email address is not whitelisted",
  })
}

function throwOtpSendFailedError(): never {
  throw new TRPCError({
    code: "INTERNAL_SERVER_ERROR",
    message: OTP_SEND_FAILED_ERROR_MESSAGE,
  })
}

export const emailSessionRouter = router({
  // Generate OTP.
  login: publicProcedure
    .input(emailSignInSchema)
    .meta({ rateLimitOptions: {} })
    .mutation(async ({ ctx, input: { email } }) => {
      const isWhitelisted = await isEmailWhitelisted(email)
      const isDeleted = await isUserDeleted(email)

      // Assert that the user is both whitelisted and not deleted
      if (!isWhitelisted || isDeleted) {
        ctx.logger.warn(
          { email, isDeleted, isWhitelisted },
          "User is not whitelisted or deleted",
        )

        throwNotWhitelistedError()
      }

      // NOTE: Skip issuing the OTP and saving to database so that
      // the person can never log in to the system user email.
      // Not rejecting error outright so that it looks like the email is valid
      if (email === env.SYSTEM_USER_EMAIL) {
        return {
          otpPrefix: createVfnPrefix(),
          email,
        }
      }

      if (!getIsEmailOtpEnabled({ gb: ctx.gb })) {
        // Consumed before the user lookup so the cooldown reveals nothing about
        // whether the email has a registered phone
        const cooldownKey = `email:${email}`
        await consumeSmsCooldown({ prisma: ctx.prisma, key: cooldownKey })

        const phone = await getSmsLoginPhone(email)
        if (!phone) {
          ctx.logger.warn(
            { email, reason: "no_registered_user_or_phone" },
            "Unable to send SMS OTP for email sign in",
          )
          throwNotWhitelistedError()
        }

        const { token, otpPrefix, isStaticOtp } = await issueOtp({
          prisma: ctx.prisma,
          req: ctx.req,
          key: email,
        })

        if (!isStaticOtp) {
          try {
            await sendSms({
              recipient: phone,
              body: createOtpSmsBody({ otpPrefix, token }),
            })
          } catch (e) {
            await releaseSmsCooldown({ prisma: ctx.prisma, key: cooldownKey })
            ctx.logger.error(
              { error: e, email, reason: "twilio_failed" },
              "Failed to send SMS OTP for email sign in",
            )
            throwOtpSendFailedError()
          }
        }

        ctx.logger.info({ email }, "OTP token stored and sign-in SMS sent")
        return { email, otpPrefix, maskedPhone: maskPhoneNumber(phone) }
      }

      const expiryMinutes = Math.floor(env.OTP_EXPIRY / 60)
      const url = new URL(getBaseUrl())

      // May have one of them fail,
      // so users may get an email but not have the token saved, but that should be fine.
      try {
        const { token, otpPrefix, isStaticOtp } = await issueOtp({
          prisma: ctx.prisma,
          req: ctx.req,
          key: email,
        })

        if (!isStaticOtp) {
          await sendMail({
            subject: `Sign in to ${url.host}`,
            body: `Your OTP is ${otpPrefix}-<b>${token}</b>. It expires in ${expiryMinutes} minutes.
      Please use this to login to your account.
      <p>If your OTP does not work, please request for a new one.</p>
      <p>If you did not request this OTP, please report it to ${ISOMER_SUPPORT_EMAIL}.</p>`,
            recipient: email,
          })
        }

        ctx.logger.info({ email }, "OTP token stored and sign-in email sent")
        return { email, otpPrefix }
      } catch (e) {
        ctx.logger.error(
          { error: e, email },
          "Failed to send OTP email for email sign in",
        )
        throwOtpSendFailedError()
      }
    }),
  verifyOtp: publicProcedure
    .input(emailVerifyOtpSchema)
    .meta({ rateLimitOptions: {} })
    .mutation(async ({ ctx, input: { email, token } }) => {
      const oldVerificationToken = await ctx.prisma.verificationToken.findFirst(
        {
          where: {
            identifier: getOtpFingerPrint(email, ctx.req),
          },
        },
      )

      if (!oldVerificationToken) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Please request for another OTP",
        })
      }

      try {
        await verifyToken(ctx.prisma, ctx.req, {
          token,
          email,
        })
      } catch (e) {
        if (e instanceof VerificationError) {
          ctx.logger.warn(
            { error: e, email },
            "Failed to verify OTP for email sign in",
          )

          throw new TRPCError({
            code: "BAD_REQUEST",
            message: e.message,
            cause: e,
          })
        }
        throw e
      }

      const newAttributes: Partial<GrowthbookAttributes> = {
        email,
      }

      await ctx.gb.setAttributes(newAttributes)

      // SMS login never creates users: only registered users have a phone
      const isEmailOtpEnabled = getIsEmailOtpEnabled({ gb: ctx.gb })
      const smsLoginPhone = isEmailOtpEnabled
        ? null
        : await getSmsLoginPhone(email)
      if (!isEmailOtpEnabled && !smsLoginPhone) {
        throwNotWhitelistedError()
      }

      const isSingpassEnabled = getIsSingpassEnabled({ gb: ctx.gb })

      if (!isSingpassEnabled) {
        const user = await db.transaction().execute(async (tx) => {
          const user = await upsertUser({
            tx,
            email,
          })

          const userId = user.id as NonNullable<SessionData["userId"]>

          await recordUserLogin({
            tx,
            userId,
            verificationToken: oldVerificationToken,
          })

          ctx.session.userId = userId
          await ctx.session.save()
          return pick(user, defaultUserSelect)
        })

        if (getIsSingpassDisabledInNonPreview({ gb: ctx.gb })) {
          if (smsLoginPhone) {
            // The session is already saved, so a failed alert must not fail the login
            await sendSms({
              recipient: smsLoginPhone,
              body: createLoginAlertSmsBody(),
            }).catch((error: unknown) =>
              ctx.logger.error(
                { error, email },
                "Failed to send login alert SMS",
              ),
            )
          } else {
            await sendLoginAlertEmail({ recipientEmail: email })
          }
        }

        return user
      }

      return db.transaction().execute(async (tx) => {
        const user = await upsertUser({
          tx,
          email,
        })

        clearSessionData(ctx.session)
        set(ctx.session, "singpass.sessionState", {
          userId: user.id,
          verificationToken: toSessionVerificationToken(oldVerificationToken),
        })
        await ctx.session.save()
        return pick(user, defaultUserSelect)
      })
    }),
})
