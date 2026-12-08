import type { MockInstance } from "vitest"
import { TRPCError } from "@trpc/server"
import { resetTables } from "tests/integration/helpers/db"
import {
  applySession,
  createMockRequest,
} from "tests/integration/helpers/iron-session"
import { setupUser, setUpWhitelist } from "tests/integration/helpers/seed"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { OTP_SEND_FAILED_ERROR_MESSAGE } from "~/constants/customErrorMessage"
import { env } from "~/env.mjs"
import * as mailService from "~/features/mail/service"
import * as growthbookLib from "~/lib/growthbook"
import * as mailLib from "~/lib/mail"
import * as smsLib from "~/lib/sms"
import { AuditLogEvent, db } from "~/server/modules/database"
import { prisma } from "~/server/prisma"
import { createCallerFactory } from "~/server/trpc"

import { createTokenHash } from "../../auth.util"
import { emailSessionRouter } from "../email.router"
import { getIpFingerprint, LOCALHOST } from "../utils"

const createCaller = createCallerFactory(emailSessionRouter)

describe("auth.email", () => {
  let caller: ReturnType<typeof createCaller>
  let session: ReturnType<typeof applySession>
  const TEST_VALID_EMAIL = "test@open.gov.sg"

  beforeEach(async () => {
    await resetTables("AuditLog", "User", "VerificationToken", "Whitelist")
    await setUpWhitelist({ email: TEST_VALID_EMAIL })
    session = applySession()
    const ctx = createMockRequest(session)
    caller = createCaller(ctx)
  })

  describe("login", () => {
    it("should throw 400 if email is not provided", async () => {
      // Act
      const result = caller.login({ email: "" })

      // Assert
      await expect(result).rejects.toThrow("Please enter an email address.")
    })

    it("should throw 400 if email is invalid", async () => {
      // Act
      const result = caller.login({ email: "not-an-email" })

      // Assert
      await expect(result).rejects.toThrow(
        "Please sign in with a valid email address.",
      )
    })

    it("should return email and a prefix if OTP is sent successfully", async () => {
      // Arrange
      const spy = vi.spyOn(mailLib, "sendMail")

      // Act
      const result = await caller.login({ email: TEST_VALID_EMAIL })

      // Assert
      const expectedReturn = {
        email: TEST_VALID_EMAIL,
        otpPrefix: expect.any(String),
      }
      expect(spy).toHaveBeenCalledWith({
        body: expect.stringContaining("Your OTP is"),
        recipient: TEST_VALID_EMAIL,
        subject: expect.stringContaining("Sign in to"),
      })
      expect(result).toEqual(expectedReturn)
    })

    it("should throw 401 if user is deleted", async () => {
      // Arrange
      await setupUser({
        name: "Deleted",
        userId: "deleted123",
        email: TEST_VALID_EMAIL,
        phone: "123",
        isDeleted: true,
      })

      // Act
      const result = caller.login({ email: TEST_VALID_EMAIL })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "UNAUTHORIZED",
          message: "Email address is not whitelisted",
        }),
      )
    })
  })

  describe("verifyOtp", () => {
    const VALID_OTP = "123456"
    const VALID_TOKEN_HASH = createTokenHash(VALID_OTP, TEST_VALID_EMAIL)
    const INVALID_OTP = "987643"
    const TEST_OTP_FINGERPRINT = getIpFingerprint(TEST_VALID_EMAIL, LOCALHOST)

    describe("when singpass is not enabled", () => {
      beforeEach(() => {
        vi.spyOn(growthbookLib, "getIsSingpassEnabled").mockReturnValue(false)
        vi.spyOn(
          growthbookLib,
          "getIsSingpassDisabledInNonPreview",
        ).mockReturnValue(true)
        caller = createCaller(createMockRequest(session))
      })

      afterEach(() => {
        vi.restoreAllMocks()
      })

      it("should successfully set session on first valid OTP", async () => {
        // Arrange
        await setupUser({ email: TEST_VALID_EMAIL })
        await prisma.verificationToken.create({
          data: {
            expires: new Date(Date.now() + env.OTP_EXPIRY * 1000),
            identifier: TEST_OTP_FINGERPRINT,
            token: VALID_TOKEN_HASH,
          },
        })

        // Act
        const result = caller.verifyOtp({
          email: TEST_VALID_EMAIL,
          token: VALID_OTP,
        })

        // Assert
        const expectedUser = {
          id: expect.any(String),
          email: TEST_VALID_EMAIL,
        }
        // Should return logged in user.
        await expect(result).resolves.toMatchObject(expectedUser)

        // Session should have been set with logged in user.
        expect(session.userId).toEqual(expectedUser.id)

        // Audit log should have been created.
        const auditLogs = await db.selectFrom("AuditLog").selectAll().execute()
        expect(auditLogs).toHaveLength(1)
        expect(auditLogs[0]?.eventType).toBe(AuditLogEvent.Login)
        expect(auditLogs[0]?.delta.before!.attempts).toBe(1)
      })

      it("should successfully set session on a subsequent valid OTP", async () => {
        // Arrange
        await setupUser({ email: TEST_VALID_EMAIL })
        await prisma.verificationToken.create({
          data: {
            expires: new Date(Date.now() + env.OTP_EXPIRY * 1000),
            identifier: TEST_OTP_FINGERPRINT,
            token: VALID_TOKEN_HASH,
          },
        })

        // Act
        await expect(
          caller.verifyOtp({
            email: TEST_VALID_EMAIL,
            token: INVALID_OTP,
          }),
        ).rejects.toThrow()

        const result = caller.verifyOtp({
          email: TEST_VALID_EMAIL,
          token: VALID_OTP,
        })

        // Assert
        const expectedUser = {
          id: expect.any(String),
          email: TEST_VALID_EMAIL,
        }
        // Should return logged in user.
        await expect(result).resolves.toMatchObject(expectedUser)
        // Session should have been set with logged in user.
        expect(session.userId).toEqual(expectedUser.id)
        // Audit log should have been created.
        const auditLogs = await db.selectFrom("AuditLog").selectAll().execute()
        expect(auditLogs).toHaveLength(1)
        expect(auditLogs[0]?.eventType).toBe(AuditLogEvent.Login)
        expect(auditLogs[0]?.delta.before!.attempts).toBe(2)
      })

      it("should set lastLoginAt when creating a new user", async () => {
        // Arrange
        const beforeLogin = new Date()
        await prisma.verificationToken.create({
          data: {
            expires: new Date(Date.now() + env.OTP_EXPIRY * 1000),
            identifier: TEST_OTP_FINGERPRINT,
            token: VALID_TOKEN_HASH,
          },
        })

        // Act
        await caller.verifyOtp({
          email: TEST_VALID_EMAIL,
          token: VALID_OTP,
        })

        // Assert
        const user = await prisma.user.findFirst({
          where: { email: TEST_VALID_EMAIL },
        })
        expect(user?.lastLoginAt).toBeInstanceOf(Date)
        expect(user?.lastLoginAt!.getTime()).toBeGreaterThan(
          beforeLogin.getTime(),
        )
      })

      it("should update lastLoginAt when user logs in", async () => {
        // Arrange
        const beforeLogin = new Date()
        await prisma.verificationToken.create({
          data: {
            expires: new Date(Date.now() + env.OTP_EXPIRY * 1000),
            identifier: TEST_OTP_FINGERPRINT,
            token: VALID_TOKEN_HASH,
          },
        })
        // Create user first
        await prisma.user.create({
          data: {
            email: TEST_VALID_EMAIL,
            name: "Test User",
            phone: "",
            lastLoginAt: null,
          },
        })

        // Act
        await caller.verifyOtp({
          email: TEST_VALID_EMAIL,
          token: VALID_OTP,
        })

        // Assert
        const user = await prisma.user.findFirst({
          where: { email: TEST_VALID_EMAIL },
        })
        expect(user?.lastLoginAt).toBeInstanceOf(Date)
        expect(user?.lastLoginAt!.getTime()).toBeGreaterThan(
          beforeLogin.getTime(),
        )
      })

      it("should send login alert email", async () => {
        // Arrange
        const alertSpy = vi
          .spyOn(mailService, "sendLoginAlertEmail")
          .mockResolvedValue()
        await setupUser({ email: TEST_VALID_EMAIL })
        await prisma.verificationToken.create({
          data: {
            expires: new Date(Date.now() + env.OTP_EXPIRY * 1000),
            identifier: TEST_OTP_FINGERPRINT,
            token: VALID_TOKEN_HASH,
          },
        })

        // Act
        await caller.verifyOtp({
          email: TEST_VALID_EMAIL,
          token: VALID_OTP,
        })

        // Assert
        expect(alertSpy).toHaveBeenCalledWith({
          recipientEmail: TEST_VALID_EMAIL,
        })
      })
    })

    describe("when singpass is enabled", () => {
      it("should successfully set session on first valid OTP", async () => {
        // Arrange
        await setupUser({ email: TEST_VALID_EMAIL })
        await prisma.verificationToken.create({
          data: {
            expires: new Date(Date.now() + env.OTP_EXPIRY * 1000),
            identifier: TEST_OTP_FINGERPRINT,
            token: VALID_TOKEN_HASH,
          },
        })

        // Act
        const result = caller.verifyOtp({
          email: TEST_VALID_EMAIL,
          token: VALID_OTP,
        })

        // Assert
        const expectedUser = {
          id: expect.any(String),
          email: TEST_VALID_EMAIL,
        }
        // Should return logged in user.
        await expect(result).resolves.toMatchObject(expectedUser)

        // Session (singpass) should have been set with logged in user.
        expect(session.singpass?.sessionState?.userId).toEqual(expectedUser.id)

        // Audit log should not have been created yet
        const auditLogs = await db.selectFrom("AuditLog").selectAll().execute()
        expect(auditLogs).toHaveLength(0)
      })

      it("should successfully set session on a subsequent valid OTP", async () => {
        // Arrange
        await setupUser({ email: TEST_VALID_EMAIL })
        await prisma.verificationToken.create({
          data: {
            expires: new Date(Date.now() + env.OTP_EXPIRY * 1000),
            identifier: TEST_OTP_FINGERPRINT,
            token: VALID_TOKEN_HASH,
          },
        })

        // Act
        await expect(
          caller.verifyOtp({
            email: TEST_VALID_EMAIL,
            token: INVALID_OTP,
          }),
        ).rejects.toThrow()

        const result = caller.verifyOtp({
          email: TEST_VALID_EMAIL,
          token: VALID_OTP,
        })

        // Assert
        const expectedUser = {
          id: expect.any(String),
          email: TEST_VALID_EMAIL,
        }
        // Should return logged in user.
        await expect(result).resolves.toMatchObject(expectedUser)

        // Session (singpass) should have been set with logged in user.
        expect(session.singpass?.sessionState?.userId).toEqual(expectedUser.id)

        // Audit log should not have been created yet
        const auditLogs = await db.selectFrom("AuditLog").selectAll().execute()
        expect(auditLogs).toHaveLength(0)
      })

      // Note: It's updated in Singpass's callback.
      it("should not set lastLoginAt when creating a new user", async () => {
        // Arrange
        await prisma.verificationToken.create({
          data: {
            expires: new Date(Date.now() + env.OTP_EXPIRY * 1000),
            identifier: TEST_OTP_FINGERPRINT,
            token: VALID_TOKEN_HASH,
          },
        })

        // Act
        await caller.verifyOtp({
          email: TEST_VALID_EMAIL,
          token: VALID_OTP,
        })

        // Assert
        const user = await prisma.user.findFirst({
          where: { email: TEST_VALID_EMAIL },
        })
        expect(user?.lastLoginAt).toBeNull()
      })

      // Note: It's updated in Singpass's callback.
      it("should not update lastLoginAt when user logs in", async () => {
        // Arrange
        await prisma.verificationToken.create({
          data: {
            expires: new Date(Date.now() + env.OTP_EXPIRY * 1000),
            identifier: TEST_OTP_FINGERPRINT,
            token: VALID_TOKEN_HASH,
          },
        })
        // Create user first
        await prisma.user.create({
          data: {
            email: TEST_VALID_EMAIL,
            name: "Test User",
            phone: "",
            lastLoginAt: null,
          },
        })

        // Act
        await caller.verifyOtp({
          email: TEST_VALID_EMAIL,
          token: VALID_OTP,
        })

        // Assert
        const user = await prisma.user.findFirst({
          where: { email: TEST_VALID_EMAIL },
        })
        expect(user?.lastLoginAt).toBeNull()
      })

      // Note: it's only sent in singpass downtime
      it("should not send login alert email", async () => {
        // Arrange
        const alertSpy = vi
          .spyOn(mailService, "sendLoginAlertEmail")
          .mockResolvedValue()
        await setupUser({ email: TEST_VALID_EMAIL })
        await prisma.verificationToken.create({
          data: {
            expires: new Date(Date.now() + env.OTP_EXPIRY * 1000),
            identifier: TEST_OTP_FINGERPRINT,
            token: VALID_TOKEN_HASH,
          },
        })

        // Act
        await caller.verifyOtp({
          email: TEST_VALID_EMAIL,
          token: VALID_OTP,
        })

        // Assert
        expect(alertSpy).not.toHaveBeenCalled()
      })
    })

    it("should throw 400 if OTP is not found", async () => {
      // Act
      const result = caller.verifyOtp({
        email: TEST_VALID_EMAIL,
        // Not created yet.
        token: INVALID_OTP,
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "BAD_REQUEST",
          message: "Please request for another OTP",
        }),
      )
      await expect(
        db.selectFrom("AuditLog").selectAll().execute(),
      ).resolves.toHaveLength(0)
    })

    it("should throw 400 if OTP is invalid", async () => {
      // Arrange
      await prisma.verificationToken.create({
        data: {
          expires: new Date(Date.now() + env.OTP_EXPIRY * 1000),
          identifier: TEST_OTP_FINGERPRINT,
          token: VALID_TOKEN_HASH,
        },
      })

      // Act
      const result = caller.verifyOtp({
        email: TEST_VALID_EMAIL,
        // OTP does not match email record.
        token: INVALID_OTP,
      })

      // Assert
      await expect(result).rejects.toMatchObject({
        code: "BAD_REQUEST",
        message: "Token is invalid or has expired",
      })
      await expect(
        db.selectFrom("AuditLog").selectAll().execute(),
      ).resolves.toHaveLength(0)
    })

    it("should throw 400 if OTP is expired", async () => {
      // Arrange
      await prisma.verificationToken.create({
        data: {
          expires: new Date(Date.now() - 1000),
          identifier: TEST_OTP_FINGERPRINT,
          token: VALID_TOKEN_HASH,
        },
      })

      // Act
      const result = caller.verifyOtp({
        email: TEST_VALID_EMAIL,
        token: VALID_OTP,
      })

      // Assert
      await expect(result).rejects.toMatchObject({
        code: "BAD_REQUEST",
        message: "Token is invalid or has expired",
      })
      await expect(
        db.selectFrom("AuditLog").selectAll().execute(),
      ).resolves.toHaveLength(0)
    })

    it("should throw 400 if max verification attempts has been reached", async () => {
      // Arrange
      await prisma.verificationToken.create({
        data: {
          expires: new Date(Date.now() + env.OTP_EXPIRY * 1000),
          identifier: TEST_OTP_FINGERPRINT,
          token: VALID_TOKEN_HASH,
          attempts: 6, // Currently hardcoded to 5 attempts.
        },
      })

      // Act
      const result = caller.verifyOtp({
        email: TEST_VALID_EMAIL,
        token: VALID_OTP,
      })

      // Assert
      await expect(result).rejects.toMatchObject({
        code: "BAD_REQUEST",
        message: "Too many attempts",
      })
      await expect(
        db.selectFrom("AuditLog").selectAll().execute(),
      ).resolves.toHaveLength(0)
    })
  })

  describe("when email OTP is disabled (SMS fallback)", () => {
    const TEST_PHONE = "+6591234541"
    const VALID_OTP = "123456"
    const TEST_OTP_FINGERPRINT = getIpFingerprint(TEST_VALID_EMAIL, LOCALHOST)

    let sendSmsSpy: MockInstance<typeof smsLib.sendSms>
    let sendMailSpy: MockInstance<typeof mailLib.sendMail>

    beforeEach(async () => {
      await resetTables("RateLimiterFlexible")
      vi.spyOn(growthbookLib, "getIsEmailOtpEnabled").mockReturnValue(false)
      sendSmsSpy = vi.spyOn(smsLib, "sendSms").mockResolvedValue()
      sendMailSpy = vi.spyOn(mailLib, "sendMail").mockResolvedValue()
    })

    afterEach(() => {
      vi.restoreAllMocks()
    })

    const storeValidOtp = () =>
      prisma.verificationToken.create({
        data: {
          expires: new Date(Date.now() + env.OTP_EXPIRY * 1000),
          identifier: TEST_OTP_FINGERPRINT,
          token: createTokenHash(VALID_OTP, TEST_VALID_EMAIL),
        },
      })

    describe("login", () => {
      it("should SMS the OTP to the registered phone instead of emailing it", async () => {
        // Arrange
        await setupUser({ email: TEST_VALID_EMAIL, phone: TEST_PHONE })

        // Act
        const result = await caller.login({ email: TEST_VALID_EMAIL })

        // Assert
        expect(result).toEqual({
          email: TEST_VALID_EMAIL,
          otpPrefix: expect.any(String),
          maskedPhone: "******41",
        })
        expect(sendSmsSpy).toHaveBeenCalledWith({
          recipient: TEST_PHONE,
          body: expect.stringContaining(`OTP is ${result.otpPrefix}-`),
        })
        expect(sendMailSpy).not.toHaveBeenCalled()
      })

      const unregisteredCases = [
        { name: "there is no registered user", phone: undefined },
        { name: "the user has no phone", phone: "" },
      ]
      for (const { name, phone } of unregisteredCases) {
        it(`should throw the not-whitelisted 401 when ${name}`, async () => {
          // Arrange
          if (phone !== undefined) {
            await setupUser({ email: TEST_VALID_EMAIL, phone })
          }

          // Act
          const result = caller.login({ email: TEST_VALID_EMAIL })

          // Assert
          await expect(result).rejects.toThrow(
            new TRPCError({
              code: "UNAUTHORIZED",
              message: "Email address is not whitelisted",
            }),
          )
          expect(sendSmsSpy).not.toHaveBeenCalled()
        })
      }

      it("should throw the OTP send failure message when Twilio fails", async () => {
        // Arrange
        await setupUser({ email: TEST_VALID_EMAIL, phone: TEST_PHONE })
        sendSmsSpy.mockRejectedValue(new Error("Twilio is down"))

        // Act
        const result = caller.login({ email: TEST_VALID_EMAIL })

        // Assert
        await expect(result).rejects.toMatchObject({
          code: "INTERNAL_SERVER_ERROR",
          message: OTP_SEND_FAILED_ERROR_MESSAGE,
        })
      })

      it("should allow an immediate retry after Twilio fails", async () => {
        // Arrange
        await setupUser({ email: TEST_VALID_EMAIL, phone: TEST_PHONE })
        sendSmsSpy.mockRejectedValueOnce(new Error("Twilio is down"))
        await expect(
          caller.login({ email: TEST_VALID_EMAIL }),
        ).rejects.toMatchObject({ code: "INTERNAL_SERVER_ERROR" })

        // Act
        const result = await caller.login({ email: TEST_VALID_EMAIL })

        // Assert
        expect(result.maskedPhone).toBe("******41")
        expect(sendSmsSpy).toHaveBeenCalledTimes(2)
      })

      // Same response either way, so the cooldown does not reveal registration
      const cooldownCases = [
        { name: "a registered user", phone: TEST_PHONE },
        { name: "an unregistered email", phone: undefined },
      ]
      for (const { name, phone } of cooldownCases) {
        it(`should throw 429 for a second request within the cooldown for ${name}`, async () => {
          // Arrange
          if (phone !== undefined) {
            await setupUser({ email: TEST_VALID_EMAIL, phone })
          }
          await caller.login({ email: TEST_VALID_EMAIL }).catch(() => undefined)

          // Act
          const result = caller.login({ email: TEST_VALID_EMAIL })

          // Assert
          await expect(result).rejects.toMatchObject({
            code: "TOO_MANY_REQUESTS",
          })
          expect(sendSmsSpy).toHaveBeenCalledTimes(phone === undefined ? 0 : 1)
        })
      }

      it("should SMS a legacy 8-digit phone as a Singapore number", async () => {
        // Arrange
        await setupUser({ email: TEST_VALID_EMAIL, phone: "91234541" })

        // Act
        await caller.login({ email: TEST_VALID_EMAIL })

        // Assert
        expect(sendSmsSpy).toHaveBeenCalledWith(
          expect.objectContaining({ recipient: "+6591234541" }),
        )
      })
    })

    describe("verifyOtp", () => {
      it("should not create a user who is not registered", async () => {
        // Arrange
        await storeValidOtp()

        // Act
        const result = caller.verifyOtp({
          email: TEST_VALID_EMAIL,
          token: VALID_OTP,
        })

        // Assert
        await expect(result).rejects.toThrow(
          new TRPCError({
            code: "UNAUTHORIZED",
            message: "Email address is not whitelisted",
          }),
        )
        await expect(
          db.selectFrom("User").selectAll().execute(),
        ).resolves.toHaveLength(0)
      })

      it("should send the login alert by SMS when Singpass is also disabled", async () => {
        // Arrange
        vi.spyOn(growthbookLib, "getIsSingpassEnabled").mockReturnValue(false)
        vi.spyOn(
          growthbookLib,
          "getIsSingpassDisabledInNonPreview",
        ).mockReturnValue(true)
        const alertEmailSpy = vi
          .spyOn(mailService, "sendLoginAlertEmail")
          .mockResolvedValue()
        await setupUser({ email: TEST_VALID_EMAIL, phone: TEST_PHONE })
        await storeValidOtp()

        // Act
        await caller.verifyOtp({ email: TEST_VALID_EMAIL, token: VALID_OTP })

        // Assert
        expect(session.userId).toBeDefined()
        expect(sendSmsSpy).toHaveBeenCalledWith({
          recipient: TEST_PHONE,
          body: expect.stringContaining("signed in to"),
        })
        expect(alertEmailSpy).not.toHaveBeenCalled()
      })

      it("should still log in when the login alert SMS fails", async () => {
        // Arrange
        vi.spyOn(growthbookLib, "getIsSingpassEnabled").mockReturnValue(false)
        vi.spyOn(
          growthbookLib,
          "getIsSingpassDisabledInNonPreview",
        ).mockReturnValue(true)
        sendSmsSpy.mockRejectedValue(new Error("Twilio is down"))
        await setupUser({ email: TEST_VALID_EMAIL, phone: TEST_PHONE })
        await storeValidOtp()

        // Act
        const result = await caller.verifyOtp({
          email: TEST_VALID_EMAIL,
          token: VALID_OTP,
        })

        // Assert
        expect(result.email).toBe(TEST_VALID_EMAIL)
        expect(session.userId).toBeDefined()
      })
    })
  })
})
