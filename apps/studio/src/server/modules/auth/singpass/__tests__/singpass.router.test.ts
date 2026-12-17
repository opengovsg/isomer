import type { SessionData, SessionVerificationToken } from "~/lib/types/session"
import { TRPCError } from "@trpc/server"
import { errors } from "openid-client"
import { resetTables } from "tests/integration/helpers/db"
import { mockGrowthBook } from "tests/integration/helpers/growthbook/mockInstance"
import {
  applySession,
  createMockRequest,
} from "tests/integration/helpers/iron-session"
import { setupUser, setUpWhitelist } from "tests/integration/helpers/seed"
import { expect, vi } from "vitest"
import { env } from "~/env.mjs"
import { mockFeatureFlags } from "~/lib/growthbookOffline"
import * as LoggerModule from "~/lib/logger"
import { AuditLogEvent, db } from "~/server/modules/database"
import { createCallerFactory } from "~/server/trpc"

import { toSessionVerificationToken } from "../../session"
import { singpassRouter } from "../singpass.router"
import * as SingpassService from "../singpass.service"

const createCaller = createCallerFactory(singpassRouter)
const TEST_VALID_EMAIL = "test@open.gov.sg"
const CALLBACK_STATE = "callback-state"
const CALLBACK_ISSUER = "https://stg-id.singpass.gov.sg/fapi"
const MOCK_ORIGINAL_UUID = "2625dd66-2cbb-414b-a136-f62bb516653c"
const MOCK_SINGPASS_UUID = "beef6054-985f-4073-ae91-cd61552e2a7d"
const MOCK_DPOP_JWK = '{"kty":"EC"}'

const MOCK_SESSION_VERIFICATION_TOKEN: SessionVerificationToken = {
  identifier: "identifier",
  token: "token",
  attempts: 0,
  expires: Date.now(),
}

describe("auth.singpass", () => {
  let caller: ReturnType<typeof createCaller>
  let session: ReturnType<typeof applySession>

  beforeEach(async () => {
    await resetTables("AuditLog", "User", "VerificationToken", "Whitelist")
    await setUpWhitelist({ email: TEST_VALID_EMAIL })
    await setupUser({ email: TEST_VALID_EMAIL })
    session = applySession()
    caller = createCaller(createMockRequest(session))
    mockGrowthBook.setForcedFeatures(mockFeatureFlags)
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe("login", () => {
    it("should throw if email verification has not been completed", async () => {
      // Act
      const result = caller.login({ landingUrl: "http://localhost" })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "BAD_REQUEST",
          message: "Email verification has not been completed",
        }),
      )
    })

    it("should return redirectUrl if login is successful", async () => {
      // Arrange
      const user = await db
        .selectFrom("User")
        .selectAll()
        .where("email", "=", TEST_VALID_EMAIL)
        .executeTakeFirstOrThrow()
      const verificationToken = await db
        .insertInto("VerificationToken")
        .values({
          expires: new Date(Date.now() + env.OTP_EXPIRY * 1000),
          identifier: "identifier",
          token: "token",
        })
        .returningAll()
        .executeTakeFirstOrThrow()

      session.singpass = {
        sessionState: {
          userId: user.id as NonNullable<
            NonNullable<SessionData["singpass"]>["sessionState"]
          >["userId"],
          verificationToken: toSessionVerificationToken(verificationToken),
          codeVerifier: "code-verifier",
          dpopPrivateJwk: MOCK_DPOP_JWK,
          nonce: "nonce",
          state: CALLBACK_STATE,
        },
      }
      await session.save()

      const getAuthorizationUrl = vi
        .spyOn(SingpassService, "getAuthorizationUrl")
        .mockResolvedValue({
          authorizationUrl:
            "https://stg-id.singpass.gov.sg/fapi/auth?client_id=some-client-id&request_uri=urn%3Aexample",
          session: {
            codeVerifier: "verifier",
            nonce: "nonce",
            state: "fapi-state",
            dpopPrivateJwk: MOCK_DPOP_JWK,
          },
        })

      // Act
      const result = await caller.login({
        landingUrl: "http://localhost",
      })

      // Assert
      expect(getAuthorizationUrl).toHaveBeenCalledOnce()
      expect(result.redirectUrl).toContain("request_uri=")
      expect(session.singpass?.sessionState?.dpopPrivateJwk).toBe(MOCK_DPOP_JWK)
    })
  })

  describe("getUserProps", () => {
    it("should throw if no session state is found", async () => {
      // Act
      const result = caller.getUserProps()

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "BAD_REQUEST",
          message: "Invalid login flow",
        }),
      )
    })

    it("should throw if user is not found", async () => {
      // Arrange
      session.singpass = {
        sessionState: {
          userId: "non-existent-user-id" as NonNullable<
            NonNullable<SessionData["singpass"]>["sessionState"]
          >["userId"],
          verificationToken: {} as never,
          codeVerifier: "code-verifier",
          dpopPrivateJwk: MOCK_DPOP_JWK,
          nonce: "nonce",
          state: CALLBACK_STATE,
        },
      }
      await session.save()

      // Act
      const result = caller.getUserProps()

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({ code: "NOT_FOUND", message: "User not found" }),
      )
    })

    it("should return name and isNewUser if session state is found", async () => {
      // Arrange
      const user = await db
        .selectFrom("User")
        .where("email", "=", TEST_VALID_EMAIL)
        .selectAll()
        .executeTakeFirstOrThrow()
      session.singpass = {
        sessionState: {
          userId: user.id as NonNullable<
            NonNullable<SessionData["singpass"]>["sessionState"]
          >["userId"],
          verificationToken: {} as never,
          codeVerifier: "code-verifier",
          dpopPrivateJwk: MOCK_DPOP_JWK,
          nonce: "nonce",
          state: CALLBACK_STATE,
        },
      }
      await session.save()

      // Act
      const result = await caller.getUserProps()

      // Assert
      expect(result).toEqual({
        name: user.name || user.email,
        isNewUser: !user.singpassUuid,
      })
    })
  })

  describe("callback", () => {
    it("rejects a callback that omits the issuer before token exchange", async () => {
      // Arrange
      const login = vi.spyOn(SingpassService, "login")

      // Cast so the missing `iss` is a runtime case, not a type error.
      // Act
      const result = caller.callback({
        state: CALLBACK_STATE,
        code: "code",
      } as { state: string; code: string; iss: string })

      // Assert
      await expect(result).rejects.toThrow(
        "Invalid input: expected string, received undefined",
      )
      await expect(result).rejects.toMatchObject({ code: "BAD_REQUEST" })
      expect(login).not.toHaveBeenCalled()
    })

    it("rejects a callback with an empty issuer before token exchange", async () => {
      // Arrange
      const login = vi.spyOn(SingpassService, "login")

      // Act
      const result = caller.callback({
        state: CALLBACK_STATE,
        code: "code",
        iss: "",
      })

      // Assert
      await expect(result).rejects.toThrow("Enter the Singpass issuer")
      await expect(result).rejects.toMatchObject({ code: "BAD_REQUEST" })
      expect(login).not.toHaveBeenCalled()
    })

    it("should throw if the callback state does not match the session", async () => {
      // Arrange
      const user = await db
        .selectFrom("User")
        .selectAll()
        .where("email", "=", TEST_VALID_EMAIL)
        .executeTakeFirstOrThrow()
      session.singpass = {
        sessionState: {
          userId: user.id as NonNullable<
            NonNullable<SessionData["singpass"]>["sessionState"]
          >["userId"],
          verificationToken: {} as never,
          codeVerifier: "code-verifier",
          dpopPrivateJwk: MOCK_DPOP_JWK,
          nonce: "nonce",
          state: CALLBACK_STATE,
        },
      }
      await session.save()
      const login = vi.spyOn(SingpassService, "login")

      // Act
      const result = caller.callback({
        state: "different-state",
        code: "code",
        iss: CALLBACK_ISSUER,
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "BAD_REQUEST",
          message: "Invalid Singpass session state",
        }),
      )
      expect(login).not.toHaveBeenCalled()
    })

    it("should throw if no session state is found", async () => {
      // Act
      const result = caller.callback({
        state: "state",
        code: "code",
        iss: CALLBACK_ISSUER,
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "BAD_REQUEST",
          message: "Invalid login flow",
        }),
      )
    })

    it("keeps token validation errors out of callback logs and the tRPC cause", async () => {
      // Arrange
      session.singpass = {
        sessionState: {
          userId: "user-id" as NonNullable<
            NonNullable<SessionData["singpass"]>["sessionState"]
          >["userId"],
          verificationToken: MOCK_SESSION_VERIFICATION_TOKEN,
          codeVerifier: "code-verifier",
          dpopPrivateJwk: MOCK_DPOP_JWK,
          nonce: "nonce",
          state: CALLBACK_STATE,
        },
      }
      await session.save()
      vi.spyOn(SingpassService, "login").mockRejectedValue(
        new errors.RPError({
          message: "Token validation failed",
          jwt: "synthetic-id-token",
        }),
      )
      const logger = LoggerModule.createBaseLogger({ path: "callback-test" })
      const logError = vi.spyOn(logger, "error").mockImplementation(() => {})

      // Act
      vi.spyOn(LoggerModule, "createBaseLogger").mockReturnValue(logger)

      // Assert
      await expect(
        caller.callback({
          state: CALLBACK_STATE,
          code: "code",
          iss: CALLBACK_ISSUER,
        }),
      ).rejects.toMatchObject({
        code: "INTERNAL_SERVER_ERROR",
        message: "Singpass login failed",
        cause: undefined,
      })
      expect(logError).toHaveBeenCalledWith(
        {
          singpassStage: "callback",
          singpassOutcome: "failure",
          reason: "token_exchange",
          singpassError: "oidc_client_error",
        },
        "Singpass FAPI: login failed",
      )
    })

    it("should throw if the Singpass UUID cannot be extracted", async () => {
      // Arrange
      session.singpass = {
        sessionState: {
          userId: "user-id" as NonNullable<
            NonNullable<SessionData["singpass"]>["sessionState"]
          >["userId"],
          verificationToken: {} as never,
          codeVerifier: "code-verifier",
          dpopPrivateJwk: MOCK_DPOP_JWK,
          nonce: "nonce",
          state: CALLBACK_STATE,
        },
      }
      await session.save()

      vi.spyOn(SingpassService, "login").mockResolvedValue({
        uuid: undefined,
      })

      // Act
      const result = caller.callback({
        state: CALLBACK_STATE,
        code: "code",
        iss: CALLBACK_ISSUER,
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Singpass login failed",
        }),
      )
    })

    it("should throw NOT_FOUND if the user's UUID from Singpass does not match the one stored in the database", async () => {
      // Arrange
      const user = await db
        .updateTable("User")
        .set({ singpassUuid: MOCK_ORIGINAL_UUID })
        .where("email", "=", TEST_VALID_EMAIL)
        .returningAll()
        .executeTakeFirstOrThrow()
      session.singpass = {
        sessionState: {
          userId: user.id as NonNullable<
            NonNullable<SessionData["singpass"]>["sessionState"]
          >["userId"],
          verificationToken: {} as never,
          codeVerifier: "code-verifier",
          dpopPrivateJwk: MOCK_DPOP_JWK,
          nonce: "nonce",
          state: CALLBACK_STATE,
        },
      }
      await session.save()

      vi.spyOn(SingpassService, "login").mockResolvedValue({
        uuid: MOCK_SINGPASS_UUID,
      })

      // Act
      const result = caller.callback({
        state: CALLBACK_STATE,
        code: "code",
        iss: CALLBACK_ISSUER,
      })

      // Assert
      await expect(result).rejects.toThrow(
        new TRPCError({
          code: "NOT_FOUND",
          message: "Singpass profile does not match user",
        }),
      )
    })

    it("should store the user's Singpass UUID in the database if it is the first-time login", async () => {
      // Arrange
      const user = await db
        .updateTable("User")
        .set({ singpassUuid: null })
        .where("email", "=", TEST_VALID_EMAIL)
        .returningAll()
        .executeTakeFirstOrThrow()
      session.singpass = {
        sessionState: {
          userId: user.id as NonNullable<
            NonNullable<SessionData["singpass"]>["sessionState"]
          >["userId"],
          verificationToken: MOCK_SESSION_VERIFICATION_TOKEN,
          codeVerifier: "code-verifier",
          dpopPrivateJwk: MOCK_DPOP_JWK,
          nonce: "nonce",
          state: CALLBACK_STATE,
        },
      }
      await session.save()

      vi.spyOn(SingpassService, "login").mockResolvedValue({
        uuid: MOCK_SINGPASS_UUID,
      })

      // Act
      await caller.callback({
        state: CALLBACK_STATE,
        code: "code",
        iss: CALLBACK_ISSUER,
      })

      // Assert
      const updatedUser = await db
        .selectFrom("User")
        .selectAll()
        .where("email", "=", TEST_VALID_EMAIL)
        .executeTakeFirstOrThrow()
      expect(updatedUser.singpassUuid).toEqual(MOCK_SINGPASS_UUID)
      // Audit log should have been created
      const auditLogs = await db.selectFrom("AuditLog").selectAll().execute()
      expect(auditLogs).toHaveLength(2)
      expect(auditLogs).toEqual([
        expect.objectContaining({
          eventType: AuditLogEvent.UserUpdate,
          delta: {
            before: expect.objectContaining({ singpassUuid: null }),
            after: expect.objectContaining({
              singpassUuid: MOCK_SINGPASS_UUID,
            }),
          },
        }),
        expect.objectContaining({
          eventType: AuditLogEvent.Login,
          delta: {
            before: expect.objectContaining({
              attempts: 1,
              identifier: MOCK_SESSION_VERIFICATION_TOKEN.identifier,
            }),
            after: null,
          },
        }),
      ])
    })

    it("forwards the Singpass issuer into token exchange", async () => {
      // Arrange
      const user = await db
        .updateTable("User")
        .set({ singpassUuid: MOCK_SINGPASS_UUID })
        .where("email", "=", TEST_VALID_EMAIL)
        .returningAll()
        .executeTakeFirstOrThrow()
      session.singpass = {
        sessionState: {
          userId: user.id as NonNullable<
            NonNullable<SessionData["singpass"]>["sessionState"]
          >["userId"],
          verificationToken: MOCK_SESSION_VERIFICATION_TOKEN,
          codeVerifier: "code-verifier",
          dpopPrivateJwk: MOCK_DPOP_JWK,
          nonce: "nonce",
          state: CALLBACK_STATE,
        },
      }
      await session.save()
      const login = vi.spyOn(SingpassService, "login").mockResolvedValue({
        uuid: MOCK_SINGPASS_UUID,
      })

      // Act
      await caller.callback({
        state: CALLBACK_STATE,
        code: "code",
        iss: CALLBACK_ISSUER,
      })

      // Assert
      expect(login).toHaveBeenCalledWith(
        expect.objectContaining({
          iss: CALLBACK_ISSUER,
          dpopPrivateJwk: MOCK_DPOP_JWK,
        }),
      )
    })

    it("should record the user's login audit log upon successful authentication", async () => {
      // Arrange
      const user = await db
        .updateTable("User")
        .set({ singpassUuid: MOCK_SINGPASS_UUID })
        .where("email", "=", TEST_VALID_EMAIL)
        .returningAll()
        .executeTakeFirstOrThrow()
      session.singpass = {
        sessionState: {
          userId: user.id as NonNullable<
            NonNullable<SessionData["singpass"]>["sessionState"]
          >["userId"],
          verificationToken: MOCK_SESSION_VERIFICATION_TOKEN,
          codeVerifier: "code-verifier",
          dpopPrivateJwk: MOCK_DPOP_JWK,
          nonce: "nonce",
          state: CALLBACK_STATE,
        },
      }
      await session.save()

      vi.spyOn(SingpassService, "login").mockResolvedValue({
        uuid: MOCK_SINGPASS_UUID,
      })

      // Act
      await caller.callback({
        state: CALLBACK_STATE,
        code: "code",
        iss: CALLBACK_ISSUER,
      })

      // Assert
      const auditLogs = await db.selectFrom("AuditLog").selectAll().execute()
      expect(auditLogs).toHaveLength(1)
      expect(auditLogs).toEqual([
        expect.objectContaining({
          eventType: AuditLogEvent.Login,
          delta: {
            before: expect.objectContaining({
              attempts: 1,
              identifier: MOCK_SESSION_VERIFICATION_TOKEN.identifier,
            }),
            after: null,
          },
        }),
      ])
    })
  })
})
